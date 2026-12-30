
import re
import numpy as np
import pandas as pd

from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS


NUMERIC_COLUMNS = [

    "word_count",
    "sentence_count",
    "nonempty_line_count",
    "unique_word_count",
    "avg_word_length",
    "mean_sentence_length",
    "std_sentence_length",
    "type_token_ratio",
    "root_ttr",
    "long_word_ratio",
    "comma_per_100_words",
    "punctuation_per_100_words",
    "connector_per_100_words",
    "prompt_term_coverage",
    "prompt_jaccard"

]


def extract_features(essay, question):

    words = re.findall(
        r"[A-Za-z]+(?:['’][A-Za-z]+)?",
        essay.lower()
    )

    n = max(len(words), 1)

    unique_words = set(words)

    sentences = [

        sentence.strip()

        for sentence in re.split(r"[.!?]+", essay)

        if sentence.strip()

    ]

    sentence_lengths = [

        len(re.findall(r"[A-Za-z]+", sentence))

        for sentence in sentences

    ]

    connectors = re.findall(

        r"\b(?:however|therefore|moreover|furthermore|"
        r"although|because|consequently|nevertheless|"
        r"for example|in addition|in conclusion)\b",

        essay.lower()

    )

    question_words = set(

        re.findall(r"[a-z]+", question.lower())

    ) - ENGLISH_STOP_WORDS

    essay_words = unique_words - ENGLISH_STOP_WORDS

    intersect = essay_words & question_words

    union = essay_words | question_words

    return {

        "word_count": len(words),

        "sentence_count": len(sentences),

        "nonempty_line_count": sum(
            bool(line.strip())
            for line in essay.splitlines()
        ),

        "unique_word_count": len(unique_words),

        "avg_word_length": (

            np.mean([len(w) for w in words])

            if words else 0

        ),

        "mean_sentence_length": (

            np.mean(sentence_lengths)

            if sentence_lengths else 0

        ),

        "std_sentence_length": (

            np.std(sentence_lengths)

            if sentence_lengths else 0

        ),

        "type_token_ratio": len(unique_words) / n,

        "root_ttr": len(unique_words) / np.sqrt(n),

        "long_word_ratio": sum(

            len(w) >= 7 for w in words

        ) / n,

        "comma_per_100_words": (
            essay.count(",") / n * 100
        ),

        "punctuation_per_100_words": (

            len(re.findall(r"[,.;:!?]", essay))

            / n * 100

        ),

        "connector_per_100_words": (
            len(connectors) / n * 100
        ),

        "prompt_term_coverage": (

            len(intersect)

            / max(len(question_words), 1)

        ),

        "prompt_jaccard": (

            len(intersect)

            / max(len(union), 1)

        )

    }


def build_writing_inputs(frame):

    rows = []

    for row in frame.itertuples():

        values = extract_features(

            str(row.essay_text),

            str(row.question)

        )

        values["essay_text"] = str(row.essay_text)

        rows.append(values)

    return pd.DataFrame(rows)[

        ["essay_text"] + NUMERIC_COLUMNS

    ]
