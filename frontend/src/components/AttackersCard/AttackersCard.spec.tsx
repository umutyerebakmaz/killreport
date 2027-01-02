import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import AttackersCard from './AttackersCard';

type Props = ComponentProps<typeof AttackersCard>;

const attackersOf = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: String(i),
    damageDone: 1000 - i,
    finalBlow: i === 0,
    securityStatus: 0,
    character: { id: 100 + i, name: `Pilot ${i + 1}` },
    corporation: null,
    alliance: null,
    shipType: null,
    weaponType: null,
  })) as unknown as Props['attackers'];

function renderCard(count: number) {
  const killmail = {
    solo: false,
    npc: false,
    attackerCount: count,
  } as unknown as Props['killmail'];
  render(<AttackersCard attackers={attackersOf(count)} killmail={killmail} />);
}

const toggle = () => screen.getByRole('button');

describe('AttackersCard', () => {
  it('has nothing to open with ten attackers or fewer', () => {
    renderCard(10);

    expect(screen.getByText('Pilot 10')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('does not render the rest until it is first opened', () => {
    renderCard(12);

    expect(screen.getByText('Pilot 10')).toBeTruthy();
    expect(screen.queryByText('Pilot 11')).toBeNull();
    expect(toggle().textContent).toBe('Show other 2 participants');
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
  });

  it('opens the rest under the first ten', () => {
    renderCard(12);

    fireEvent.click(toggle());

    expect(screen.getByText('Pilot 12').closest('[inert]')).toBeNull();
    expect(toggle().textContent).toBe('Show less');
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
  });

  it('keeps the rest in place while it slides shut, out of reach', () => {
    renderCard(12);

    fireEvent.click(toggle());
    fireEvent.click(toggle());

    expect(screen.getByText('Pilot 12').closest('[inert]')).not.toBeNull();
    expect(screen.getByText('Pilot 10').closest('[inert]')).toBeNull();
    expect(toggle().textContent).toBe('Show other 2 participants');
  });

  it("slides an alliance's corporations open and shut", () => {
    const attackers = attackersOf(1).map((a) => ({
      ...a,
      alliance: { id: 3, name: 'Alliance Three' },
      corporation: { id: 2, name: 'Corp Two' },
    })) as Props['attackers'];
    render(
      <AttackersCard
        attackers={attackers}
        killmail={
          { solo: false, npc: false, attackerCount: 1 } as Props['killmail']
        }
      />,
    );
    const button = screen.getByRole('button', {
      name: 'Show corporations of Alliance Three',
    });
    // The attacker's own row names the corporation too; the list comes after
    const listed = () => screen.getAllByText('Corp Two').at(-1)!;

    expect(listed().closest('[inert]')).not.toBeNull();

    fireEvent.click(button);
    expect(listed().closest('[inert]')).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('true');

    // Anywhere on the row does the same
    fireEvent.click(button.parentElement!);
    expect(listed().closest('[inert]')).not.toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });
});
