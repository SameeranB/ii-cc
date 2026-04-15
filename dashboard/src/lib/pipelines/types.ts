// TS types mirroring the iteration-3 pipeline schema.
// These mirror schemas/pipeline.schema.json — the Python validator is authoritative;
// the loader trusts well-formed files.

export type StepType = 'procedure' | 'subagent' | 'skill' | 'command' | 'input';

export type WhenLeafSuccess = {
	step: string;
	success: boolean;
};

export type WhenLeafAnswer = {
	step: string;
	answer: string;
};

export type WhenAll = {
	all: WhenExpr[];
};

export type WhenAny = {
	any: WhenExpr[];
};

export type WhenNot = {
	not: WhenExpr;
};

export type WhenExpr = WhenLeafSuccess | WhenLeafAnswer | WhenAll | WhenAny | WhenNot;

export interface ContextBlock {
	'allowed-tools'?: string[];
	paths?: string[];
}

interface StepBase {
	id: string;
	type: StepType;
	name?: string;
	description?: string;
	when?: WhenExpr;
	next?: string;
	on_fail?: string;
	maxRetries?: number;
	verify?: string[];
}

export interface ProcedureStep extends StepBase {
	type: 'procedure';
	procedure: string;
	args?: string;
}

export interface SubagentStep extends StepBase {
	type: 'subagent';
	subagent: string;
	prompt: string;
	context?: ContextBlock;
}

export interface SkillStep extends StepBase {
	type: 'skill';
	skill: string;
	prompt: string;
	context?: ContextBlock;
}

export interface CommandStep extends StepBase {
	type: 'command';
	command: string;
	args?: string;
}

export interface InputStep extends StepBase {
	type: 'input';
	kind: 'text' | 'select';
	key: string;
	message: string;
	options?: string[];
	default?: string;
}

export type Step = ProcedureStep | SubagentStep | SkillStep | CommandStep | InputStep;

export interface Pipeline {
	name: string;
	version: number;
	description?: string;
	maxSteps?: number;
	steps: Step[];
}
