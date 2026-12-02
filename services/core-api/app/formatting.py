"""Small formatters shared by the routers and matching."""


def hhmm(t: str) -> str:
    """"10:00:00" from the database → "10:00", the contract's time format."""
    return t[:5]
