import urllib.request

url = "http://localhost:5173/src/components/MMOGame.tsx"
try:
    data = urllib.request.urlopen(url, timeout=30).read().decode("utf-8", "replace")
    print("FETCHED", len(data), "bytes")
    print("has_ebaif:", "ebaif" in data)
    idx = data.find("ebaif")
    if idx >= 0:
        print("SNIPPET:", data[max(0, idx - 120):idx + 240].replace("\n", " "))
except Exception as e:
    print("FETCH ERROR:", repr(e))
