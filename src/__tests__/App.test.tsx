import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';

describe('CiteSlay AI App integration', () => {
  it('renders scorecard, annotated manuscript, and allows inspecting and rewriting claims', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('heading', { name: /CiteSlay AI/i })).toBeInTheDocument();
    expect(screen.getByTestId('trust-index')).toBeInTheDocument();

    // Select Claim #3 (68% vs 52% numeric mismatch)
    await user.click(screen.getByTestId('annotated-claim-3'));
    expect(screen.getByText(/NUMERIC_MISMATCH|NUMERIC MISMATCH/i)).toBeInTheDocument();

    // Apply calibrated rewrite (replaces 68% with 52%)
    const applyBtn = screen.getByRole('button', { name: /Apply Rewrite/i });
    await user.click(applyBtn);

    expect(screen.getByTestId('annotated-claim-3')).toHaveTextContent('52%');
  });

  it('switches sample scenarios and filters claims by verdict', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /EdTech AI Tutoring Review/i }));
    expect(screen.getAllByText(/Scaffolded Socratic AI hints/i).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /Contradicted/i }));
    expect(screen.getByText(/No claims match the active filter/i)).toBeInTheDocument();
  });

  it('adds a new primary source and runs local AI second-opinion critique', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByLabelText(/Citation key/i));
    await user.paste('[4]');
    await user.type(screen.getByLabelText(/Source title/i), 'Rural Drift Study');
    await user.type(
      screen.getByLabelText(/Source excerpt/i),
      'Unmonitored models increase diagnostic disparities by 27% across rural clinics.'
    );
    await user.click(screen.getByRole('button', { name: /Add Source & Re-Audit/i }));

    // Dangling citation badge for [4] should disappear once [4] is added
    expect(screen.queryByText(/Missing references: \[4\]/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Run AI Second-Opinion Critique/i }));
    expect(await screen.findByText(/Local Deterministic NLP Engine/i)).toBeInTheDocument();
  });
});
