import { roll, match } from "./index";

// テストコード
console.log("=== TRPG dice roll test ===\n");

const testCases = [
	"1d2",
	"calc 3d6+2",
	"4d8-1test",
	"(√(2d10)*5)**2",
	"This text has no dice",
	"It's 2d6 + 1d8 - 3",
	"Dice nested: 1d2d3d4d5"
];

testCases.forEach((testText) => {
	console.log(`Input: "${testText}"`);
	const hasDice = match(testText);
	console.log(`Include any dice: ${hasDice ? "Y" : "N"}`);

	if (!hasDice) {
		console.log();
		return;
	}

	const result = roll(testText);
	if (result) {
		console.log(`dice: ${result.dice}`);
		console.log(`formula: ${result.formula}`);
		console.log(`result: ${result.result}`);
		console.log(`output: ${result.output}`);
		console.log(`output_short: ${result.output_short}`);
	} else {
		console.log("No result returned from roll function.");
	}
	console.log();
});
