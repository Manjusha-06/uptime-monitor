const Incident = require('../src/models/Incident');
const { handleStatusChange } = require('../src/services/incidentService');

describe('incident status transitions', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('opens one incident when status changes to DOWN', async () => {
    jest.spyOn(Incident, 'findOne').mockResolvedValue(null);
    const create = jest.spyOn(Incident, 'create').mockResolvedValue({});
    const monitor = { _id: 'monitor-id' };

    await handleStatusChange(monitor, 'UP', 'DOWN', 'HTTP 500');

    expect(create).toHaveBeenCalledWith({
      monitor: 'monitor-id',
      reason: 'HTTP 500',
    });
  });

  test('does not create a duplicate incident when already DOWN', async () => {
    const findOne = jest.spyOn(Incident, 'findOne');
    const create = jest.spyOn(Incident, 'create');

    await handleStatusChange({ _id: 'monitor-id' }, 'DOWN', 'DOWN', 'HTTP 500');

    expect(findOne).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  test('resolves an open incident when status changes back UP', async () => {
    const incident = { save: jest.fn().mockResolvedValue(undefined) };
    jest.spyOn(Incident, 'findOne').mockResolvedValue(incident);

    await handleStatusChange({ _id: 'monitor-id' }, 'DOWN', 'UP');

    expect(incident.status).toBe('RESOLVED');
    expect(incident.resolvedAt).toBeInstanceOf(Date);
    expect(incident.save).toHaveBeenCalled();
  });

  test('does nothing when status remains UP', async () => {
    const findOne = jest.spyOn(Incident, 'findOne');
    const create = jest.spyOn(Incident, 'create');

    await handleStatusChange({ _id: 'monitor-id' }, 'UP', 'UP');

    expect(findOne).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  test('does not create a second OPEN incident on a transition to DOWN', async () => {
    jest.spyOn(Incident, 'findOne').mockResolvedValue({ _id: 'open-incident' });
    const create = jest.spyOn(Incident, 'create');

    await handleStatusChange({ _id: 'monitor-id' }, 'UNKNOWN', 'DOWN', 'timeout');

    expect(create).not.toHaveBeenCalled();
  });
});
