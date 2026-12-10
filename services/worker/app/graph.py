"""LangGraph-compatible report intake and interrupt-guarded human-verification workflow graphs."""

from dataclasses import dataclass
from typing import Callable, Optional


@dataclass
class WorkflowState:
    workflow_id: str
    campus_id: str
    report_id: Optional[str] = None
    report_version: Optional[int] = None
    claim_id: Optional[str] = None
    graph_thread_id: Optional[str] = None
    stage: str = "intake"
    feature_version: Optional[str] = None
    candidate_ids: list[str] = None
    score_breakdowns: list[dict] = None
    uncertainty_flags: list[str] = None
    required_information: list[str] = None
    decision_event_id: Optional[str] = None
    attempts: int = 0
    error_code: Optional[str] = None
    updated_at: Optional[str] = None

    def __post_init__(self):
        self.candidate_ids = self.candidate_ids or []
        self.score_breakdowns = self.score_breakdowns or []
        self.uncertainty_flags = self.uncertainty_flags or []
        self.required_information = self.required_information or []


class StateGraphCompat:
    """Small LangGraph-compatible state graph used if LangGraph is unavailable."""

    def __init__(self, initial_stage: str, interrupt_after: Optional[str] = None):
        self.initial_stage = initial_stage
        self.interrupt_after = interrupt_after
        self.nodes: dict[str, Callable[[WorkflowState], WorkflowState]] = {}
        self.edges: dict[str, str] = {}

    def add_node(self, name: str, fn: Callable[[WorkflowState], WorkflowState]):
        self.nodes[name] = fn

    def add_edge(self, source: str, target: str):
        self.edges[source] = target

    def compile(self):
        return self

    def invoke(self, state: WorkflowState, resume_decision_event_id: Optional[str] = None):
        current = state.stage if state.stage in self.nodes else self.initial_stage
        state.stage = current
        while current in self.nodes:
            state = self.nodes[current](state)
            if current == self.interrupt_after and resume_decision_event_id is None:
                state.stage = current
                state.uncertainty_flags.append("human_review_pending")
                return state
            nxt = self.edges.get(current)
            if not nxt:
                break
            current = nxt
            state.stage = current
        return state


def build_report_graph(intake_fn, evidence_fn, matching_fn):
    graph = StateGraphCompat("intake")
    graph.add_node("intake", intake_fn)
    graph.add_node("evidence", evidence_fn)
    graph.add_node("matching", matching_fn)
    graph.add_edge("intake", "evidence")
    graph.add_edge("evidence", "matching")
    return graph.compile()


def build_claim_graph(verification_fn, recovery_fn):
    graph = StateGraphCompat("verification", interrupt_after="verification")
    graph.add_node("verification", verification_fn)
    graph.add_node("recovery", recovery_fn)
    graph.add_edge("verification", "recovery")
    return graph.compile()
