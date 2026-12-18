import { render, screen } from '@testing-library/react';
import ExternalLink from '../../../../src/client/component/ExternalLink';

describe('<ExternalLink />', () => {
  it.each(['http://example.com', 'https://example.com'])('renders an HTTP link for %s', href => {
    render(<ExternalLink href={href}>Transit operator</ExternalLink>);

    expect(screen.getByRole('link', { name: 'Transit operator' }).getAttribute('href')).toBe(href);
  });

  // eslint-disable-next-line no-script-url -- Test rejection of unsafe URLs.
  it.each(['javascript://alert(1)', 'data:text/html,unsafe'])(
    'renders %s as text instead of a link',
    href => {
      render(<ExternalLink href={href}>Transit operator</ExternalLink>);

      expect(screen.queryByRole('link')).toBeNull();
      expect(screen.getByText('Transit operator').textContent).toBe('Transit operator');
    },
  );
});
