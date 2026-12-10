from services.worker.app.graph import WorkflowState, build_claim_graph, build_report_graph
from services.worker.app.eval_retrieval import evaluate, fictional_dataset


def test_report_graph_runs_intake_evidence_matching():
    def intake(state):
        state.stage = "intake"
        return state

    def evidence(state):
        state.feature_version = "demo-baseline-v1"
        return state

    def matching(state):
        state.candidate_ids = ["found-1"]
        return state

    graph = build_report_graph(intake, evidence, matching)
    result = graph.invoke(WorkflowState("wf-1", "campus-a", "lost-1", 1))
    assert result.feature_version == "demo-baseline-v1"
    assert result.candidate_ids == ["found-1"]
    assert result.stage == "matching"


def test_claim_graph_interrupt_and_verified_resume():
    def verification(state):
        state.stage = "verification"
        return state

    def recovery(state):
        state.stage = "recovery"
        return state

    graph = build_claim_graph(verification, recovery)
    state = WorkflowState("wf-2", "campus-a", claim_id="claim-1")
    interrupted = graph.invoke(state)
    assert interrupted.stage == "verification"
    assert "human_review_pending" in interrupted.uncertainty_flags

    resumed = graph.invoke(interrupted, resume_decision_event_id="event-approved")
    assert resumed.stage == "recovery"


def test_claim_resume_requires_server_decision_id():
    def verification(state):
        return state

    def recovery(state):
        state.stage = "recovery"
        return state

    graph = build_claim_graph(verification, recovery)
    interrupted = graph.invoke(WorkflowState("wf-3", "campus-a", claim_id="claim-1"))
    assert "human_review_pending" in interrupted.uncertainty_flags
    assert interrupted.decision_event_id is None


def test_fictional_evaluation_runs():
    dataset = fictional_dataset()
    assert len(dataset) >= 30
    result = evaluate(dataset)
    assert result["pairs"] >= 30
    assert result["model"] == "demo-baseline-v1"
