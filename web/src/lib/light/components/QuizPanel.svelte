<script lang="ts">
	import { COLOR_SWATCHES } from '../quizColors';
	import { QUIZ, answerOf } from '../quiz';
	import { applyQuestion, quiz } from '../lightStore';

	let q = $derived(QUIZ[$quiz.index]);
	let answer = $derived(answerOf(q));

	function start() {
		quiz.set({ active: true, index: 0, choice: null, correct: 0, answered: 0 });
		applyQuestion(0);
	}

	function choose(c: string) {
		if ($quiz.choice !== null) return;
		quiz.update((s) => ({ ...s, choice: c, answered: s.answered + 1, correct: s.correct + (c === answer ? 1 : 0) }));
	}

	function next() {
		const index = $quiz.index + 1;
		if (index >= QUIZ.length) {
			quiz.update((s) => ({ ...s, index: QUIZ.length, choice: null }));
			return;
		}
		quiz.update((s) => ({ ...s, index, choice: null }));
		applyQuestion(index);
	}

	function stop() {
		quiz.update((s) => ({ ...s, active: false, choice: null }));
	}
</script>

<div class="quiz" class:active={$quiz.active}>
	{#if !$quiz.active}
		<div class="intro">
			<b>Erst vorhersagen, dann nachschauen:</b> {QUIZ.length} Fragen wie im Test. Die Simulation stellt die Situation ein
			und verdeckt das Ergebnis, bis du geantwortet hast.
		</div>
		<button class="primary" onclick={start}>Quiz starten</button>
	{:else if $quiz.index >= QUIZ.length}
		<div class="intro">
			<b>Fertig!</b> {$quiz.correct} von {$quiz.answered} richtig.
		</div>
		<button class="primary" onclick={start}>Nochmals</button>
		<button onclick={stop}>Beenden</button>
	{:else}
		<div class="head">
			<span class="count">Frage {$quiz.index + 1} / {QUIZ.length} · {$quiz.correct} richtig</span>
			<button class="small" onclick={stop}>Quiz beenden</button>
		</div>
		<p class="question">{q.text}</p>
		<div class="choices">
			{#each q.choices as c (c)}
				<button
					class="choice"
					class:right={$quiz.choice !== null && c === answer}
					class:wrong={$quiz.choice === c && c !== answer}
					disabled={$quiz.choice !== null}
					onclick={() => choose(c)}
				>
					{#if COLOR_SWATCHES[c]}<span class="dot" style:background={COLOR_SWATCHES[c]}></span>{/if}{c}
				</button>
			{/each}
		</div>
		{#if $quiz.choice !== null}
			<p class="feedback" class:ok={$quiz.choice === answer}>
				<b>{$quiz.choice === answer ? 'Richtig!' : `Nicht ganz: ${answer}.`}</b>
				{q.explanation}
				{#if q.side !== 'none'}<span class="look">Schau dir das Ergebnis unten an.</span>{/if}
			</p>
			<button class="primary" onclick={next}>{$quiz.index + 1 < QUIZ.length ? 'Nächste Frage' : 'Auswertung'}</button>
		{/if}
	{/if}
</div>

<style>
	.quiz {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 14px;
		background: #222;
		border: 1px solid #3a3a3a;
		border-radius: 8px;
		padding: 12px 14px;
		font-size: 0.92rem;
	}

	.quiz.active {
		flex-direction: column;
		align-items: stretch;
		border-color: #2a7d2a;
		/* stays visible while scrolling down to the scene the question is about */
		position: sticky;
		top: 0;
		z-index: 60;
		box-shadow: 0 4px 16px rgba(0, 0, 0, 0.6);
	}

	.intro {
		color: #ccc;
		flex: 1;
		min-width: 260px;
	}

	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		color: #999;
		font-size: 0.85rem;
	}

	.question {
		margin: 0;
		font-size: 1.05rem;
		color: #fff;
	}

	.choices {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	button {
		background: #333;
		color: #fff;
		border: 1px solid #666;
		border-radius: 5px;
		padding: 6px 12px;
		cursor: pointer;
		font-size: 0.9rem;
		width: fit-content;
	}

	button.primary {
		background: #2a7d2a;
		border-color: #2a7d2a;
	}

	button.small {
		padding: 3px 8px;
		font-size: 0.8rem;
	}

	.choice {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.choice:disabled {
		cursor: default;
		opacity: 0.6;
	}

	.choice.right {
		opacity: 1;
		border-color: #2ecc71;
		box-shadow: 0 0 0 2px #2ecc71 inset;
	}

	.choice.wrong {
		opacity: 1;
		border-color: #e74c3c;
		box-shadow: 0 0 0 2px #e74c3c inset;
	}

	.dot {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		display: inline-block;
		border: 1px solid #666;
	}

	.feedback {
		margin: 0;
		color: #f0b2a8;
		line-height: 1.45;
	}

	.feedback.ok {
		color: #9fd3a8;
	}

	.look {
		color: #aaa;
	}
</style>
