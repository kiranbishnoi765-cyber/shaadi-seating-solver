# Deploying Shaadi Seating Solver to AWS

This backend uses **Python 3.12 standard library only** (zero pip dependencies), so all 4 Lambda functions can be zipped directly from `backend/`.

## 1. Package the Backend Zip
From `backend/`:
```powershell
Compress-Archive -Path models.py,seed_data.py,solver.py,handlers -DestinationPath shaadi-backend.zip -Force
```

## 2. Create the 3 Step Functions Task Lambdas
Create three **Python 3.12** Lambda functions using `shaadi-backend.zip` (default execution role):
1. `shaadi-validate-guests` -> Handler: `handlers.validate_guests.lambda_handler`
2. `shaadi-solve-or-repair` -> Handler: `handlers.solve_or_repair.lambda_handler`
3. `shaadi-score-plan` -> Handler: `handlers.score_plan.lambda_handler`

## 3. Create the Step Functions Express Workflow
1. Open **AWS Step Functions -> State machines -> Create state machine**.
2. Choose **Express** (required for `StartSyncExecution`).
3. Paste `backend/step_functions/state_machine.asl.json` and replace `${ValidateGuestsArn}`, `${SolveOrRepairArn}`, and `${ScorePlanArn}` with your 3 Lambda ARNs.
4. Grant the state machine IAM role `lambda:InvokeFunction` on those 3 Lambdas. Copy the State Machine ARN.

## 4. Create the API Gateway Entry Lambda
1. Create a 4th **Python 3.12** Lambda `shaadi-api-entry` using `shaadi-backend.zip`:
   - Handler: `handlers.api_entry.lambda_handler`
   - Environment variable: `STATE_MACHINE_ARN=<your-express-state-machine-arn>`
   - IAM permission: `states:StartSyncExecution` on your Express State Machine ARN.

## 5. Configure Amazon API Gateway (REST API + Full CORS)
1. Create a **REST API** (`shaadi-seating-api`).
2. Create resources `/solve` and `/rsvp-repair`.
3. Under each resource, create `POST` (Lambda Proxy Integration -> `shaadi-api-entry`) and `OPTIONS` (Enable CORS in Actions -> Enable CORS, or route `OPTIONS` to `shaadi-api-entry`).
4. **4xx/5xx CORS**: Under **Gateway Responses** -> `DEFAULT_4XX` and `DEFAULT_5XX`, add header `Access-Control-Allow-Origin` = `'*'`.
5. Deploy API to stage `prod` and copy the Invoke URL (e.g., `https://xxxx.execute-api.us-east-1.amazonaws.com/prod`).

## 6. Connect Frontend
In `frontend/src/services/api.js`, set `USE_MOCK_API = false` and set `VITE_API_BASE_URL` in AWS Amplify Environment Variables to your API Gateway `prod` Invoke URL.
