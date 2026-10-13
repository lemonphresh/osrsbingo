import { getAvailableNodes } from './availableTasks';

const makeNode = (nodeId, overrides = {}) => ({
  nodeId,
  nodeType: 'STANDARD',
  difficultyTier: 1,
  ...overrides,
});

const makeTeam = (overrides = {}) => ({
  teamId: 'team-1',
  innTransactions: [],
  ...overrides,
});

describe('getAvailableNodes', () => {
  it('returns only available nodes', () => {
    const nodes = [makeNode('available'), makeNode('locked')];
    const statuses = { available: 'available', locked: 'locked' };

    expect(getAvailableNodes(nodes, makeTeam(), (node) => statuses[node.nodeId])).toEqual([
      nodes[0],
    ]);
  });

  it('includes a completed inn until the team purchases from it', () => {
    const inn = makeNode('inn-1', { nodeType: 'INN' });
    const getStatus = () => 'completed';

    expect(getAvailableNodes([inn], makeTeam(), getStatus)).toEqual([inn]);
    expect(
      getAvailableNodes([inn], makeTeam({ innTransactions: [{ nodeId: inn.nodeId }] }), getStatus)
    ).toEqual([]);
  });

  it('puts every node in an available inn group before ordinary groups', () => {
    const nodes = [
      makeNode('ordinary', { locationGroupId: 'a' }),
      makeNode('inn-sibling', { locationGroupId: 'z', difficultyTier: 1 }),
      makeNode('inn', { nodeType: 'INN', locationGroupId: 'z', difficultyTier: 3 }),
    ];

    const result = getAvailableNodes(nodes, makeTeam(), (node) =>
      node.nodeType === 'INN' ? 'completed' : 'available'
    );

    expect(result.map((node) => node.nodeId)).toEqual(['inn-sibling', 'inn', 'ordinary']);
  });

  it('keeps groups together and sorts their nodes by difficulty', () => {
    const nodes = [
      makeNode('b-hard', { locationGroupId: 'b', difficultyTier: 5 }),
      makeNode('a-medium', { locationGroupId: 'a', difficultyTier: 3 }),
      makeNode('b-easy', { locationGroupId: 'b', difficultyTier: 1 }),
      makeNode('a-easy', { locationGroupId: 'a', difficultyTier: 1 }),
    ];

    const result = getAvailableNodes(nodes, makeTeam(), () => 'available');

    expect(result.map((node) => node.nodeId)).toEqual(['a-easy', 'a-medium', 'b-easy', 'b-hard']);
  });
});
