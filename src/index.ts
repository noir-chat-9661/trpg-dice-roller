function rollDice(sides: number): number {
	return Math.floor(Math.random() * sides) + 1;
}

interface DiceRoll {
	notation: string;
	rolls: number[];
	total: number;
}

interface NestedStep {
	before: string;
	after: string;
	rolls: number[];
	total: number;
}

export interface DiceCalculationResult {
	dice: string;
	formula: string;
	result: number;
	output: string;
	output_short: string;
}

export function containsDice(text: string): boolean {
	if (!/\d+d\d+/i.test(text)) {
		return false;
	}

	const hasValidExpressionChars = /[\d+\-*/()^√]/.test(text);

	return hasValidExpressionChars;
}

function expandNestedDiceWithSteps(expression: string): {
	expanded: string;
	steps: NestedStep[];
} {
	const steps: NestedStep[] = [];
	let current = expression;

	const fullPattern = /\d+d\d+d\d+(?:d\d+)*/gi;

	current = current.replace(fullPattern, (match) => {
		let temp = match;

		while (/^\d+d\d+d/.test(temp)) {
			const before = temp;
			temp = temp.replace(/^(\d+)d(\d+)d/, (m, first, middle) => {
				const count = parseInt(first);
				const sides = parseInt(middle);
				const rolls: number[] = [];

				for (let i = 0; i < count; i++) {
					rolls.push(rollDice(sides));
				}

				const total = rolls.reduce((sum, roll) => sum + roll, 0);

				const after = `${total}d${temp.substring(m.length)}`;

				steps.push({
					before,
					after,
					rolls,
					total,
				});

				return `${total}d`;
			});
		}

		const finalMatch = temp.match(/^(\d+)d(\d+)$/);
		if (finalMatch) {
			const count = parseInt(finalMatch[1]);
			const sides = parseInt(finalMatch[2]);
			const rolls: number[] = [];

			for (let i = 0; i < count; i++) {
				rolls.push(rollDice(sides));
			}

			const total = rolls.reduce((sum, roll) => sum + roll, 0);

			steps.push({
				before: temp,
				after: `(${rolls.join(" + ")})`,
				rolls,
				total,
			});

			return total.toString();
		}

		return temp;
	});

	return { expanded: current, steps };
}

function expandDiceNotation(expression: string): {
	expanded: string;
	diceRolls: DiceRoll[];
} {
	const dicePattern = /(\d+)d(\d+)/gi;
	const diceRolls: DiceRoll[] = [];

	const expanded = expression.replace(dicePattern, (match) => {
		const diceMatch = match.match(/(\d+)d(\d+)/i);
		if (!diceMatch) return match;

		const count = parseInt(diceMatch[1]);
		const sides = parseInt(diceMatch[2]);

		const rolls: number[] = [];
		for (let i = 0; i < count; i++) {
			rolls.push(rollDice(sides));
		}

		const total = rolls.reduce((sum, roll) => sum + roll, 0);

		diceRolls.push({
			notation: match,
			rolls,
			total,
		});

		return total.toString();
	});

	return { expanded, diceRolls };
}

function evaluateExpression(expression: string): number {
	try {
		const cleanExpr = expression.replace(/√/g, "").replace(/\s/g, "");
		if (/[a-zA-Z]/.test(cleanExpr)) {
			throw new Error("Invalid characters in expression");
		}

		let processedExpr = expression.replace(/\s/g, "");

		processedExpr = processedExpr.replace(/√\(([^)]+)\)/g, "Math.sqrt($1)");
		processedExpr = processedExpr.replace(/√(\d+)/g, "Math.sqrt($1)");

		let changed = true;
		while (changed) {
			const before = processedExpr;
			processedExpr = processedExpr.replace(
				/(\([^()]+\))\*\*(\([^()]+\))/g,
				"Math.pow($1,$2)"
			);
			processedExpr = processedExpr.replace(
				/(\([^()]+\))\*\*(\d+\.?\d*)/g,
				"Math.pow($1,$2)"
			);
			processedExpr = processedExpr.replace(
				/(\d+\.?\d*)\*\*(\([^()]+\))/g,
				"Math.pow($1,$2)"
			);
			processedExpr = processedExpr.replace(
				/(\d+\.?\d*)\*\*(\d+\.?\d*)/g,
				"Math.pow($1,$2)"
			);
			changed = before !== processedExpr;
		}

		changed = true;
		while (changed) {
			const before = processedExpr;
			processedExpr = processedExpr.replace(
				/(\([^()]+\))\^(\([^()]+\))/g,
				"Math.pow($1,$2)"
			);
			processedExpr = processedExpr.replace(
				/(\([^()]+\))\^(\d+\.?\d*)/g,
				"Math.pow($1,$2)"
			);
			processedExpr = processedExpr.replace(
				/(\d+\.?\d*)\^(\([^()]+\))/g,
				"Math.pow($1,$2)"
			);
			processedExpr = processedExpr.replace(
				/(\d+\.?\d*)\^(\d+\.?\d*)/g,
				"Math.pow($1,$2)"
			);
			changed = before !== processedExpr;
		}

		const result = new Function("return " + processedExpr)();

		if (isNaN(result) || !isFinite(result)) {
			throw new Error("Invalid mathematical result (NaN or Infinite)");
		}

		return result;
	} catch (error) {
		throw new Error("Error evaluating expression: " + (error as Error).message);
	}
}

function extractDiceExpressions(text: string): string[] {
	const expressions: string[] = [];

	const nestedPattern = /\d+d\d+d\d+(?:d\d+)*/gi;
	let match;
	const nestedMatches: { text: string; start: number; end: number }[] = [];
	while ((match = nestedPattern.exec(text)) !== null) {
		nestedMatches.push({
			text: match[0],
			start: match.index,
			end: match.index + match[0].length,
		});
		expressions.push(match[0]);
	}

	const allDiceMatches: { text: string; start: number; end: number }[] = [];
	const dicePattern = /\d+d\d+/gi;
	let diceMatch: RegExpExecArray | null;
	while ((diceMatch = dicePattern.exec(text)) !== null) {
		const isPartOfNested = nestedMatches.some((nm) => {
			return nm.start <= diceMatch!.index && diceMatch!.index < nm.end;
		});

		if (!isPartOfNested) {
			allDiceMatches.push({
				text: diceMatch[0],
				start: diceMatch.index,
				end: diceMatch.index + diceMatch[0].length,
			});
		}
	}

	if (allDiceMatches.length > 0) {
		const firstDice = allDiceMatches[0];
		const lastDice = allDiceMatches[allDiceMatches.length - 1];

		let exprStart = firstDice.start;
		let exprEnd = lastDice.end;

		let openParens = 0;
		for (let j = firstDice.start - 1; j >= 0; j--) {
			const char = text[j];

			if (char === ")") {
				openParens++;
				exprStart = j;
			} else if (char === "(") {
				if (openParens > 0) {
					openParens--;
				}
				exprStart = j;
			} else if (/[\d.]/.test(char)) {
				exprStart = j;
			} else if (/[+\-*/^√]/.test(char)) {
				exprStart = j;
				if (char === "*" && j > 0 && text[j - 1] === "*") {
					exprStart = j - 1;
				}
			} else if (char !== " ") {
				exprStart = j + 1;
				break;
			}
		}

		openParens = 0;
		for (let j = exprStart; j < lastDice.end; j++) {
			if (text[j] === "(") openParens++;
			else if (text[j] === ")") openParens--;
		}

		let j = lastDice.end;
		while (j < text.length) {
			const char = text[j];

			if (char === " ") {
				j++;
				continue;
			}

			if (char === "(") {
				openParens++;
				exprEnd = j + 1;
				j++;
			} else if (char === ")") {
				openParens--;
				exprEnd = j + 1;
				j++;

				if (openParens === 0) {
					let nextOpPos = j;
					while (nextOpPos < text.length && text[nextOpPos] === " ")
						nextOpPos++;

					if (
						nextOpPos < text.length &&
						/[+\-*/^√]/.test(text[nextOpPos])
					) {
						continue;
					} else {
						break;
					}
				}
			} else if (/[\d.]/.test(char)) {
				exprEnd = j + 1;
				j++;
			} else if (/[+\-*/^√]/.test(char)) {
				exprEnd = j + 1;
				j++;
				if (char === "*" && j < text.length && text[j] === "*") {
					exprEnd = j + 1;
					j++;
				}
			} else {
				break;
			}
		}

		let expr = text.slice(exprStart, exprEnd).trim();
		expr = expr.replace(/^[+\-*/^]+/, "");

		if (expr && containsDice(expr)) {
			expressions.push(expr);
		}
	}

	const uniqueExpressions = Array.from(new Set(expressions));

	const filtered = uniqueExpressions.filter((expr) => {
		const isSubstring = uniqueExpressions.some((other) => {
			if (other === expr) return false;
			if (other.length <= expr.length) return false;
			return other.includes(expr);
		});
		return !isSubstring;
	});

	if (filtered.length === 0 && uniqueExpressions.length > 0) {
		const longest = uniqueExpressions.reduce((a, b) =>
			a.length >= b.length ? a : b
		);
		return [longest];
	}

	return filtered;
}

export function calculateDiceExpression(
	text: string
): DiceCalculationResult | null {
	const expressions = extractDiceExpressions(text);
	if (expressions.length === 0) return null;

	const dice = expressions[0];

	const nestedResult = expandNestedDiceWithSteps(dice);
	const hasNested = nestedResult.steps.length > 0;

	const diceResult = expandDiceNotation(nestedResult.expanded);
	const expandedExpr = diceResult.expanded;

	const result = evaluateExpression(expandedExpr);
	const roundedResult = Math.round(result * 100) / 100;

	let output = dice;
	if (hasNested) {
		for (let i = 0; i < nestedResult.steps.length; i++) {
			const step = nestedResult.steps[i];
			const rollsStr = step.rolls.join("+");

			if (i < nestedResult.steps.length - 1) {
				const nextStep = nestedResult.steps[i + 1];
				output += ` → (${rollsStr})d${
					nextStep.before.match(/d(\d+.*)$/)?.[1] || ""
				}`;
			} else {
				output += ` → (${rollsStr})`;
			}
		}
		output += ` = ${roundedResult}`;
	} else if (diceResult.diceRolls.length > 0) {
		let tempDice = dice;

		for (const dr of diceResult.diceRolls) {
			const rollsStr = dr.rolls.join("+");
			tempDice = tempDice.replace(dr.notation, `(${rollsStr})`);
		}

		output = `${dice} → ${tempDice} = ${roundedResult}`;
	}

	let output_short = dice;
	if (hasNested) {
		const lastStep = nestedResult.steps[nestedResult.steps.length - 1];
		output_short += ` → (${lastStep.total})`;

		if (diceResult.diceRolls.length > 0) {
			let shortExpr = nestedResult.expanded;
			for (const dr of diceResult.diceRolls) {
				shortExpr = shortExpr.replace(dr.notation, `(${dr.total})`);
			}
			output_short += ` → ${shortExpr} = ${roundedResult}`;
		} else {
			output_short += ` = ${roundedResult}`;
		}
	} else if (diceResult.diceRolls.length > 0) {
		let shortExpr = dice;
		for (const dr of diceResult.diceRolls) {
			shortExpr = shortExpr.replace(dr.notation, `(${dr.total})`);
		}
		output_short = `${dice} → ${shortExpr} = ${roundedResult}`;
	}

	let formula: string;
	if (hasNested) {
		const lastStep = nestedResult.steps[nestedResult.steps.length - 1];
		const rollsStr = lastStep.rolls.join("+");

		if (diceResult.diceRolls.length === 0) {
			formula = `(${rollsStr}) = ${roundedResult}`;
		} else {
			formula = `${expandedExpr} = ${roundedResult}`;
		}
	} else {
		formula = `${expandedExpr} = ${roundedResult}`;
	}

	formula = formula
		.replace(/\+/g, " + ")
		.replace(/-/g, " - ")
		.replace(/(?<!\*)\*(?!\*)/g, " * ")
		.replace(/\//g, " / ")
		.replace(/\^/g, " ^ ")
		.replace(/\*\*/g, " ** ")
		.replace(/\s+/g, " ")
		.trim();

	output = output
		.replace(/\+/g, " + ")
		.replace(/-/g, " - ")
		.replace(/(?<!\*)\*(?!\*)/g, " * ")
		.replace(/\//g, " / ")
		.replace(/\^/g, " ^ ")
		.replace(/\*\*/g, " ** ")
		.replace(/\s+/g, " ")
		.trim();

	output_short = output_short
		.replace(/\+/g, " + ")
		.replace(/-/g, " - ")
		.replace(/(?<!\*)\*(?!\*)/g, " * ")
		.replace(/\//g, " / ")
		.replace(/\^/g, " ^ ")
		.replace(/\*\*/g, " ** ")
		.replace(/\s+/g, " ")
		.trim();

	return {
		dice,
		formula,
		result: roundedResult,
		output,
		output_short,
	};
}

export const roll = calculateDiceExpression;
export const match = containsDice;
