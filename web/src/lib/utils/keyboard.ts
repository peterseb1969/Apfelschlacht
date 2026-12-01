/**
 * True when a key event originates from a text-entry element, so global
 * simulation shortcuts (Space, G, …) must not react or call preventDefault.
 */
export function isTypingInField(e: KeyboardEvent): boolean {
	const el = e.target as HTMLElement | null;
	if (!el) return false;
	if (el.isContentEditable) return true;
	const tag = el.tagName;
	return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}
