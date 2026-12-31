import { fireEvent, screen, waitFor } from '@testing-library/react';
import Modal from 'react-modal';

import { renderWithProviders } from '../../helpers/mock-providers';
import MenuDrawer from '../../../../src/client/component/MenuDrawer';

describe('<MenuDrawer />', () => {
  beforeAll(() => Modal.setAppElement(document.createElement('div')));

  afterAll(async () => {
    // Unmounting an open drawer delays portal removal by closeTimeoutMS.
    await waitFor(() => expect(document.querySelector('.ReactModalPortal')).toBeNull());
  });

  it('should request closing from the close button', () => {
    const onRequestChange = vi.fn();
    renderWithProviders(
      <MenuDrawer open label="Main menu" onRequestChange={onRequestChange} breakpoint="large">
        <div>content</div>
      </MenuDrawer>,
      { config: { CONFIG: 'default' } },
    );

    expect(screen.getByRole('dialog', { name: 'Main menu' })).toBeTruthy();
    expect(screen.getByText('content')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onRequestChange).toHaveBeenCalledTimes(1);
  });

  it('should use a custom close label', () => {
    renderWithProviders(
      <MenuDrawer
        open
        label="Main menu"
        onRequestChange={() => {}}
        breakpoint="large"
        closeLabel="Close the main menu"
      >
        <div>content</div>
      </MenuDrawer>,
      { config: { CONFIG: 'default' } },
    );

    expect(screen.getByRole('button', { name: 'Close the main menu' })).toBeTruthy();
  });
});
