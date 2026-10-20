import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@chakra-ui/react', () => {
  const React = require('react');
  const passthrough =
    (tag = 'div') =>
    ({ children, leftIcon, ...props }) =>
      React.createElement(tag, props, leftIcon, children);

  return {
    Box: passthrough(),
    StatGroup: passthrough(),
    Stat: passthrough(),
    StatLabel: passthrough('span'),
    StatNumber: passthrough('span'),
    StatHelpText: passthrough('span'),
    Image: ({ alt }) => React.createElement('img', { alt }),
    HStack: passthrough(),
    VStack: passthrough(),
    Badge: passthrough('span'),
    Text: passthrough('span'),
    Progress: ({ value }) =>
      React.createElement('div', { role: 'progressbar', 'aria-valuenow': value }),
    Icon: () => React.createElement('span'),
    Tooltip: passthrough(),
    Button: passthrough('button'),
    useColorMode: () => ({ colorMode: 'dark' }),
    Skeleton: () => React.createElement('div', { 'data-testid': 'skeleton' }),
  };
});

jest.mock('@chakra-ui/icons', () => ({ InfoIcon: () => null, WarningIcon: () => null }));
jest.mock('react-icons/fa', () => ({ FaHome: () => null }));

import EnhancedTeamStats from './EnhancedTeamStats';

test('shows completion, keys, and the available-inn action without placeholder activity', () => {
  const onVisitInn = jest.fn();
  const { container } = render(
    <EnhancedTeamStats
      team={{
        completedNodes: ['node-1', 'node-2'],
        keysHeld: [
          { color: 'red', quantity: 2 },
          { color: 'blue', quantity: 1 },
        ],
      }}
      maxCompletableNodes={4}
      availableInns={[{ nodeId: 'inn-1' }]}
      onVisitInn={onVisitInn}
    />
  );

  expect(container).toHaveTextContent('2/ 4');
  expect(screen.getByText('50% complete')).toBeInTheDocument();
  expect(screen.getByText('3')).toBeInTheDocument();
  expect(screen.queryByText('Active')).not.toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');

  fireEvent.click(screen.getByRole('button', { name: /trade at inn \(1 available\)/i }));
  expect(onVisitInn).toHaveBeenCalledTimes(1);
});

test('renders loading placeholders instead of stats', () => {
  render(<EnhancedTeamStats team={{}} loading />);

  expect(screen.getAllByTestId('skeleton')).toHaveLength(3);
  expect(screen.queryByText('Nodes Done')).not.toBeInTheDocument();
});
