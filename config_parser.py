import os

def parse_config(raw):
    parts = raw.split(",")
    name = parts[0]
    port = int(parts[1])
    debug = bool(port)
    return {"name": name, "port": port, "debug": debug}
