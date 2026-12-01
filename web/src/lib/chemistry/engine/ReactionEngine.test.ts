import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReactionEngine } from './ReactionEngine';
import type { ReactionDefinition } from './types';

afterEach(() => vi.restoreAllMocks());

function reaction(partial: Partial<ReactionDefinition>): ReactionDefinition {
	return {
		id: 't', name: 't', equation: '', category: 'equilibrium', description: '',
		species: [], reactants: [], products: [], forwardRate: 1, reverseRate: 0, reversible: false,
		...partial
	} as ReactionDefinition;
}

describe('ReactionEngine', () => {
	it('A + B ⇌ C builds a collision rule and a decay rule', () => {
		const e = new ReactionEngine(reaction({ reactants: ['A', 'B'], products: ['C'], forwardRate: 1, reverseRate: 0.3, reversible: true }));
		expect(e.matchCollision('B', 'A')?.products).toEqual(['C']); // order-independent
		expect(e.decayRules).toEqual([{ fromSpecies: 'C', toSpecies: ['A', 'B'], rate: 0.3 }]);
	});

	it('C → A + B is a decay, its reverse a collision', () => {
		const e = new ReactionEngine(reaction({ reactants: ['C'], products: ['A', 'B'], forwardRate: 0.2, reverseRate: 1, reversible: true }));
		expect(e.decayRules).toEqual([{ fromSpecies: 'C', toSpecies: ['A', 'B'], rate: 0.2 }]);
		expect(e.matchCollision('A', 'B')?.products).toEqual(['C']);
	});

	it('irreversible reactions have no reverse rule', () => {
		const e = new ReactionEngine(reaction({ reactants: ['A', 'B'], products: ['C', 'D'], reversible: false, reverseRate: 1 }));
		expect(e.matchCollision('C', 'D')).toBeNull();
	});

	it('respects collision probability', () => {
		const e = new ReactionEngine(reaction({ reactants: ['A', 'B'], products: ['C'], forwardRate: 0.25 }));
		vi.spyOn(Math, 'random').mockReturnValue(0.2);
		expect(e.matchCollision('A', 'B')).not.toBeNull();
		vi.spyOn(Math, 'random').mockReturnValue(0.3);
		expect(e.matchCollision('A', 'B')).toBeNull();
	});

	it('uses per-step rules for multi-step reactions', () => {
		const e = new ReactionEngine(reaction({
			reactants: ['X'], products: ['Y'],
			steps: [
				{ reactants: ['A', 'B'], products: ['C'], forwardRate: 1, reverseRate: 0, reversible: false, equation: '' },
				{ reactants: ['C'], products: ['D', 'E'], forwardRate: 0.5, reverseRate: 0, reversible: false, equation: '' }
			]
		} as Partial<ReactionDefinition>));
		expect(e.matchCollision('A', 'B')?.products).toEqual(['C']);
		expect(e.decayRules).toEqual([{ fromSpecies: 'C', toSpecies: ['D', 'E'], rate: 0.5 }]);
	});
});
