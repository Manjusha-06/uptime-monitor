const axios = require('axios');
const dns = require('node:dns').promises;
const net = require('node:net');
const CheckResult = require('../models/CheckResult');
const incidentService = require('./incidentService');

const isPrivateAddress = (address) => {
  const version = net.isIP(address);
  if (version === 4) {
    const [a, b] = address.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }

  if (version === 6) {
    const normalized = address.toLowerCase();
    const mappedAddress = normalized.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
    if (mappedAddress) {
      return isPrivateAddress(mappedAddress[1]);
    }
    return (
      normalized === '::' ||
      normalized === '::1' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb') ||
      normalized.startsWith('::ffff:127.')
    );
  }
  return false;
};

const resolvePublicHost = async (hostname) => {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === 'localhost.localdomain'
  ) {
    throw new Error('Checks to localhost are blocked in production');
  }

  const literalVersion = net.isIP(host);
  const addresses = literalVersion
    ? [{ address: host, family: literalVersion }]
    : await dns.lookup(host, { all: true, verbatim: true });

  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) {
    throw new Error('Checks to private IP addresses are blocked in production');
  }

  return addresses;
};

const createSafeLookup = () => (hostname, options, callback) => {
  // Resolve every redirect destination too, and pin each validated answer.
  resolvePublicHost(hostname).then((addresses) => {
    if (options && options.all) {
      callback(null, addresses);
      return;
    }
    const address = addresses[0];
    callback(null, address.address, address.family);
  }).catch(callback);
};

const checkMonitor = async (monitor) => {
  const checkedAt = new Date();
  const startedAt = Date.now();
  let status = 'DOWN';
  let statusCode;
  let error;
  let responseTimeMs;

  try {
    const parsedUrl = new URL(monitor.url);
    let lookup;
    if (process.env.NODE_ENV === 'production') {
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        throw new Error('Only HTTP and HTTPS checks are allowed');
      }
      await resolvePublicHost(parsedUrl.hostname);
      lookup = createSafeLookup();
    }

    const response = await axios.get(monitor.url, {
      timeout: 10000,
      validateStatus: () => true,
      maxRedirects: 5,
      headers: { 'User-Agent': 'UptimeMonitor/1.0' },
      ...(lookup && { proxy: false }),
      ...(lookup && { lookup }),
    });
    responseTimeMs = Date.now() - startedAt;
    statusCode = response.status;
    if (statusCode >= 200 && statusCode < 400) {
      status = 'UP';
    } else {
      error = `HTTP ${statusCode}`;
    }
  } catch (requestError) {
    responseTimeMs = Date.now() - startedAt;
    statusCode = requestError.response && requestError.response.status;
    error = requestError.message || 'Request failed';
  }

  const previousStatus = monitor.currentStatus;
  const result = await CheckResult.create({
    monitor: monitor._id,
    status,
    responseTimeMs,
    statusCode,
    error,
    checkedAt,
  });

  monitor.currentStatus = status;
  monitor.lastCheckedAt = checkedAt;
  await monitor.save();

  await incidentService.handleStatusChange(
    monitor,
    previousStatus,
    status,
    error || (statusCode ? `HTTP ${statusCode}` : undefined)
  );
  return result;
};

module.exports = { checkMonitor, isPrivateAddress };
