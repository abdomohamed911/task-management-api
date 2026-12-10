"""Text handling shared by the seed and index scripts.

The same rules are implemented in src/workspace/search.js so the API can tokenise
a query exactly the way the index was built. tests/unit/tokenizer.test.js compares
the two on the samples this module writes, so a change on one side shows up as a
failing test instead of quietly worse search results.
"""

STOPWORDS = sorted(
    """
    a about after all also am an and any are as at be because been before being
    both but by can could did do does doing down during each few for from further
    had has have having he her here hers him his how i if in into is it its itself
    just me more most my no nor not now of off on once only or other our out over
    own same she should so some such than that the their them then there these they
    this those through to too under until up very was we were what when where which
    while who whom why will with you your
    """.split()
)

MIN_LENGTH = 2


def tokenize(text):
    tokens = []
    for piece in "".join(ch.lower() if ch.isalnum() else " " for ch in str(text or "")).split():
        token = piece
        if len(token) < MIN_LENGTH:
            continue
        if len(token) > 3 and token.endswith("ies"):
            token = token[:-3] + "y"
        elif len(token) > 4 and token.endswith("es") and token[:-2].endswith(("s", "x", "z", "ch", "sh")):
            token = token[:-2]
        elif len(token) > 3 and token.endswith("s") and not token.endswith("ss"):
            token = token[:-1]
        if len(token) < MIN_LENGTH or token in STOPWORDS:
            continue
        tokens.append(token)
    return tokens


def rules():
    return {"stopwords": STOPWORDS, "minLength": MIN_LENGTH}
