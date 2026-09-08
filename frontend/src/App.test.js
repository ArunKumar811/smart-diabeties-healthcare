import { render, screen } from '@testing-library/react';
import App from './App';

test('renders home page header', () => {
  render(<App />);
  expect(screen.getByText(/HealthHub/i)).toBeInTheDocument();
});
