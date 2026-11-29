const API = (() => {
    async function request(url, opts = {}) {
        const res = await fetch(url, {
            headers: { 'Content-Type': 'application/json' },
            ...opts,
        });
        if (!res.ok) {
            let msg = `HTTP ${res.status}`;
            try {
                const data = await res.json();
                if (data.error) msg = data.error;
            } catch { /* ignore */ }
            throw new Error(msg);
        }
        if (res.status === 204) return null;
        return res.json();
    }

    return {
        saveResult(payload) {
            return request('/api/results', {
                method: 'POST',
                body: JSON.stringify(payload),
            });
        },
        leaderboard(limit = 10) {
            return request(`/api/leaderboard?limit=${limit}`);
        },
        playerBest(name) {
            return request(`/api/players/${encodeURIComponent(name)}/best`);
        },
    };
})();