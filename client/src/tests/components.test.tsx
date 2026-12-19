import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AnswerOptionCard } from '../components/AnswerOptionCard';
import { VisualExplanations } from '../components/VisualExplanations';

describe('UI Components', () => {
  it('renders AnswerOptionCard with accessible label including color-independent geometric shape', () => {
    const onClick = vi.fn();
    render(<AnswerOptionCard optionKey="A" text="Attention" onClick={onClick} />);
    const btn = screen.getByRole('button', { name: /Option A \(Triangle\): Attention/i });
    expect(btn).toBeTruthy();
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders Q21 contextual attention visual when revealed', () => {
    render(<VisualExplanations visualType="cat-it-attention" revealed={true} />);
    expect(screen.getByText(/Contextual Attention Visualization/i)).toBeTruthy();
    expect(screen.getByText('cat')).toBeTruthy();
    expect(screen.getByText('it')).toBeTruthy();
  });
});
