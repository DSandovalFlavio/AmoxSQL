# Asking the AI in Analyst

**🌐 English · [Español](../../es/analyst/asking-ai.md)**

> Type the question in your own words and the AI answers with steps, the same ones you would make with clicks. Nothing changes until you accept it, and you always see what is sent.

<img src="../../images/analyst/proposal.png" alt="The AI proposes three steps to get each region's share, with Apply, Keep as a new answer and Discard" width="100%" />

## What it is

The AI **does not calculate**: it proposes the steps, and the engine works out the numbers on your machine. That is why you can check where every figure came from and fix a step with a click.

It is optional. Without setting it up, everything in Analyst works with clicks.

## Setting it up

The first time, **Set up AI** asks two things:

1. **Where it runs.** A **cloud model**, with your own key (entered in **Settings › AI**), or **on this computer** with Ollama.
2. **What a cloud model can see:**

| Level | What it receives besides your question |
|---|---|
| **Only file and column names** | The names. It builds the steps, but it cannot tell you what the numbers say |
| **Names and 5 sample rows** *(the default)* | The names and 5 rows of each file. It understands your data better, and does not see the results |
| **The results too** | Also up to 50 rows of the result you are looking at, so it can explain it |

The line **under the box** says at every moment who receives what. The project's other files go by name only: if the AI needs one, it asks you.

If the workspace has an [AI policy](../user-guide/workspaces.md), the policy wins over this choice. What you choose here applies to Analyst; Studio's Assistant and Deep Dive have their own settings.

## How to use it

### Ask
Type in the box, also from the start screen without having opened anything. Above the box are the files the question is about: remove them or add others with **Add a file**.

The answer arrives as a **proposal**: you see the result before accepting it, and **Before / Proposal** compares it with what you had.

- **Apply to this answer** puts it in the answer you have open.
- **Keep as a new answer** saves it separately.
- **Discard** drops it. You can also type what to change in it.

**Ctrl+Z** undoes what you applied, too.

### Deep Dive, for a "why"

<img src="../../images/analyst/deep-dive-plan.png" alt="A Deep Dive plan with three parts, with the permission to see the results turned off" width="100%" />

A question such as "why did sales fall?" does not fit in one table. The AI then proposes a plan of up to five parts; you can also ask for one with **Deep Dive**, in the box. Remove the parts you do not want and press **Start Deep Dive**. Nothing runs before that, and it says roughly how many calls it will make.

Each part becomes one more answer in the session, with its steps, and the ones you already had do not change.

<img src="../../images/analyst/deep-dive.png" alt="A finished Deep Dive: the conclusion on top and each finding as an answer" width="100%" />

**To write the conclusion it has to see the results**, and that is a separate permission that is off by default: *Let it see the results of this Deep Dive*. Without it you have every table and draw the conclusion yourself; you can ask it to write one later.

The figures in that text are compared with the tables, and if one is not in them, it says so. If a result changes afterwards, it warns you that the text was written before.

## Reference

| Thing | Detail |
|---|---|
| What the AI can do | Propose steps, answer with a text, propose a Deep Dive or ask for a file. It does not write files or change anything on its own |
| If it proposes something that cannot be calculated | AmoxSQL checks it before showing it to you and asks for a correction once |
| Usage | Each question is one call to your provider, or two if it had to correct itself. A Deep Dive is one per part and one more for the conclusion |
| Where it is saved | The conversation goes with the session, in `.amoxsql/analyst/`. The settings, in `config.json` |

## Tips and gems

- **Read the steps before applying.** "Amount" may not be the column you had in mind.
- **Name things as your file does:** "amount by region" lands better than "how are we doing".
- **Sensitive data?** Use *Only file and column names*, or a model on your own machine.
- **See the conversation:** the chat button, at the top right, shows everything asked in the session.

## Related

- [Analyst](analyst.md)
- [Providers and models](../ai/providers-and-models.md) · [Studio's Deep Dive](../ai/deep-dive.md)
- [Workspaces](../user-guide/workspaces.md) · [Local-first](../concepts/local-first.md)
