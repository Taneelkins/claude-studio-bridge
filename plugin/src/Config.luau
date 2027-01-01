--!strict
-- Connection settings for the Claude bridge.
-- "localhost", not 127.0.0.1: Roblox HttpService now refuses literal private/reserved
-- IPs ("Request to private/reserved IP addresses is not allowed", 2026-12-21).

return {
	VERSION = "2.0.4",
	URL = "http://localhost:44755",
	REQUEST_ENDPOINT = "/request",
	RESPONSE_ENDPOINT = "/response",
	STUDIOS_ENDPOINT = "/studios",

	-- Seconds to wait before retrying after the bridge is unreachable.
	POLL_BACKOFF = 1,
	-- Print a help hint only after this many consecutive failures (~seconds).
	-- High enough that the brief reconnect after a playtest doesn't trigger it.
	HINT_AFTER_FAILURES = 20,
}
