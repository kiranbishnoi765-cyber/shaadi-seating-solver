"""API Gateway REST API Entry Lambda calling Step Functions StartSyncExecution."""

from __future__ import annotations

import json
import os
import boto3

CORS_HEADERS = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
}


def _response(status_code: int, body: dict) -> dict:
    return {
        "statusCode": status_code,
        "headers": CORS_HEADERS,
        "body": json.dumps(body),
    }


def lambda_handler(event: dict, context: object = None) -> dict:
    method = (event.get("httpMethod") or "").upper()
    if method == "OPTIONS":
        return _response(200, {"ok": True})

    path = event.get("path") or ""
    state_machine_arn = os.environ.get("STATE_MACHINE_ARN", "")
    if not state_machine_arn:
        return _response(500, {"error": "STATE_MACHINE_ARN environment variable is not set."})

    try:
        raw_body = event.get("body") or "{}"
        body = json.loads(raw_body) if isinstance(raw_body, str) else raw_body
    except json.JSONDecodeError:
        return _response(400, {"error": "Invalid JSON request body."})

    if path.endswith("/solve"):
        sfn_input = {"mode": "solve", **body}
    elif path.endswith("/rsvp-repair"):
        sfn_input = {
            "mode": "rsvp_repair",
            "current_tables": body.get("current_tables"),
            "new_group": body.get("new_group"),
        }
    else:
        return _response(404, {"error": f"Unsupported route: {path}"})

    try:
        sfn = boto3.client("stepfunctions")
        result = sfn.start_sync_execution(
            stateMachineArn=state_machine_arn,
            input=json.dumps(sfn_input),
        )
        if result.get("status") != "SUCCEEDED":
            return _response(400, {
                "error": result.get("cause") or result.get("error") or "Workflow execution failed."
            })
        return _response(200, json.loads(result["output"]))
    except Exception as exc:
        return _response(500, {"error": str(exc)})
