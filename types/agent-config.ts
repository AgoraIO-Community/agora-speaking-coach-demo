export interface ScenarioConfig {
  id: string;
  title: string;
  role: string;
  workflow: string;
  guardrails: string;
  /** Short English opening spoken by the coach; names the language and lesson. */
  greeting: string;
}
