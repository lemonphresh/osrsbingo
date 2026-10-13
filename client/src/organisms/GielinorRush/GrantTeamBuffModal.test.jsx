import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import GrantTeamBuffModal from './GrantTeamBuffModal';

jest.mock('@chakra-ui/react', () => {
  const React = require('react');
  const component =
    (tag) =>
    ({ children, ...props }) =>
      React.createElement(tag, props, children);

  return {
    Box: component('div'),
    HStack: component('div'),
    Icon: () => null,
    Modal: ({ isOpen, children }) =>
      isOpen ? React.createElement('div', { role: 'dialog' }, children) : null,
    ModalBody: component('div'),
    ModalCloseButton: () => null,
    ModalContent: component('div'),
    ModalHeader: component('h2'),
    ModalOverlay: () => null,
    Select: ({ children, value, onChange }) =>
      React.createElement('select', { value, onChange }, children),
    Text: component('span'),
    VStack: component('div'),
  };
});

jest.mock('react-icons/fa', () => ({ FaGift: () => null }));
jest.mock('./GRAdminGiveBuff', () => ({ team }) => <div>Buff manager for {team.teamName}</div>);

describe('GrantTeamBuffModal', () => {
  const teams = [
    { teamId: 'alpha', teamName: 'Alpha' },
    { teamId: 'beta', teamName: 'Beta' },
  ];

  it('starts without an implicitly selected team', () => {
    render(
      <GrantTeamBuffModal
        isOpen
        onClose={jest.fn()}
        eventId="event"
        teams={teams}
        onUpdate={jest.fn()}
        selectedTeamId=""
        onSelectedTeamChange={jest.fn()}
      />
    );

    expect(screen.getByText('No team selected.')).toBeInTheDocument();
  });

  it('shows the existing buff manager for the controlled selection', () => {
    const onSelectedTeamChange = jest.fn();
    render(
      <GrantTeamBuffModal
        isOpen
        onClose={jest.fn()}
        eventId="event"
        teams={teams}
        onUpdate={jest.fn()}
        selectedTeamId="beta"
        onSelectedTeamChange={onSelectedTeamChange}
      />
    );

    expect(screen.getByText('Buff manager for Beta')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'alpha' } });
    expect(onSelectedTeamChange).toHaveBeenCalledWith('alpha');
  });
});
