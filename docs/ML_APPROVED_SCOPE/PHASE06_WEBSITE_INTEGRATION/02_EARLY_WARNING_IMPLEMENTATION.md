# Early-warning implementation

`build_activity_support_report` keeps the immutable cutoff, ownership filter, score-availability policy, and missing-score counts. It never consumes the OULAD model. `POST /ml/research/early-warning/infer` accepts only the documented 13-column research feature vector and returns the actual artifact prediction and probability with an explicit OULAD research interpretation.

The endpoint is not a learner risk score, does not write a prediction, and is not called by the dashboard. Missing columns, unavailable artifacts, and hash mismatches fail closed.
