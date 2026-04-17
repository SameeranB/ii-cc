# Switch to ii first

We are currently piggybacking on claude code CLI as a plugin. Before that, we were trying to configure pi-mono to work with ii.
However, I have come to realise that the job of ii is distinct enough to warrent seperation.

We will be converting our dashboard to an electron app, and moving all control to it.

The distinct job of ii is to provide a platform for engineers to manager their agentic engineering. 

All the current features remain the same. They will just be available as integrated pty terminals in the electron app.
We will still use claude code cli to run things, but now we will be able to run pipelines as each step in agents called by the cli. making it more deterministic. 

we will also be applying a few libraries to further improve the visibility. we will use DSPy to help manage the primitives. We will use the dspy interface and offer that as the configurations in our primitive detail views.

we will also use pydantic logfire to add LLM tracing to catch detailed tracing on each LLM call. We will add otel dashboard that shows in the electron UI. This way we treat the actual AI system coding the codebase as a production AI infrastructure. Helping us get more useful visbility and real optimisations. 
