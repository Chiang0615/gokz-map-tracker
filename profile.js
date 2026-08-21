const STEAM_KEY = 'GOKZ_TRACKER_STEAM_ID';

const EXP_STAGES = [
    { name: "🌱 Newbie (新手)", minPoints: 0, maxPoints: 5000 },
    { name: "🚶 Amateur (业余)", minPoints: 5000, maxPoints: 15000 },
    { name: "☘️ Casual (休闲玩家)", minPoints: 15000, maxPoints: 40000 },
    { name: "🔹 Regular (常规高手)", minPoints: 40000, maxPoints: 80000 },
    { name: "⚡ Skilled (技术大佬)", minPoints: 80000, maxPoints: 150000 },
    { name: "🔥 Expert (KZ 专家)", minPoints: 150000, maxPoints: 300000 },
    { name: "👑 Master (顶尖大师)", minPoints: 300000, maxPoints: 500000 },
    { name: "🏆 Legend (传奇传说)", minPoints: 500000, maxPoints: 1000000 }
];

// 🔗 页面加载时优先解析 URL 参数，无参数则解析本地缓存
window.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const steamIdParam = urlParams.get('steamid');
    const savedSteamId = localStorage.getItem(STEAM_KEY);

    const targetId = steamIdParam || savedSteamId;

    if (targetId && document.getElementById('profile-steam-id')) {
        document.getElementById('profile-steam-id').value = targetId;
        loadUserProfile();
    }
});

async function loadUserProfile() {
    const steamId = document.getElementById('profile-steam-id').value.trim();
    if (!steamId || !/^\d{17}$/.test(steamId)) {
        alert('请输入正确的 17 位 Steam ID64！');
        return;
    }

    const btn = document.getElementById('btn-load-profile');
    btn.disabled = true;
    btn.innerText = '正在精准同步 Global/KZGO 全服 Rank...';

    localStorage.setItem(STEAM_KEY, steamId);

    try {
        const res = await fetch(`https://kztimerglobal.com/api/v2.0/players?steamid64=${steamId}`);
        
        let name = `SteamID: ${steamId}`;
        let maxPoints = 0;
        let bestRank = "未上榜";
        let avgPoints = "0.00";
        let apiAvatarUrl = "";

        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0) {
                data.forEach(p => {
                    if (p.name) name = p.name;
                    if (p.avatar_url) apiAvatarUrl = p.avatar_url;

                    if ((p.points || 0) >= maxPoints) {
                        maxPoints = p.points || 0;
                        bestRank = p.rank ? `#${p.rank}` : "未上榜";
                        if (p.records && p.records > 0) {
                            avgPoints = (maxPoints / p.records).toFixed(2);
                        }
                    }
                });
            }
        }

        // 兜底方案：如果 Player 接口查不到积分，拉取顶尖记录计算
        if (maxPoints === 0) {
            const fallbackRes = await fetch(`https://kztimerglobal.com/api/v2.0/records/top?steamid64=${steamId}&limit=100`);
            if (fallbackRes.ok) {
                const records = await fallbackRes.json();
                if (records.length > 0) {
                    name = records[0].player_name || name;
                    records.forEach(r => maxPoints += (r.points || 0));
                    avgPoints = (maxPoints / records.length).toFixed(2);
                    bestRank = "已认证";
                }
            }
        }

        renderProfile({
            name: name,
            points: maxPoints,
            avgPoints: avgPoints,
            rank: bestRank,
            avatarUrl: apiAvatarUrl
        }, steamId);

        // 🚀 触发最新战绩加载
        fetchRecentActivity(steamId);

    } catch (e) {
        console.error(e);
        alert('读取个人 Rank 数据失败，请检查网络连接。');
    } finally {
        btn.disabled = false;
        btn.innerText = '📊 加载 Profile 与 EXP 详情';
    }
}

function renderProfile(player, steamId) {
    document.getElementById('profile-header').style.display = 'flex';
    document.getElementById('exp-box').style.display = 'block';

    document.getElementById('p-name').innerText = player.name;
    document.getElementById('p-rank').innerHTML = `
        全服 Rank: <span style="color:#2ed573;">${player.rank}</span> | 
        总积分 (EXP): <span style="color:#ffa502;">${Number(player.points).toLocaleString()} PTS</span> | 
        平均单图积分: <span style="color:#1e90ff;">${player.avgPoints} AVG</span>
    `;

    const avatarImg = document.getElementById('p-avatar-img');
    const avatarFallback = document.getElementById('p-avatar-fallback');
    
    if (avatarImg && avatarFallback) {
        const primaryUrl = player.avatarUrl || `https://avatars.steamstatic.com/${steamId}_full.jpg`;
        const fallbackUrl = `https://steampowered-api.com/avatar/${steamId}.jpg`;

        avatarImg.src = primaryUrl;
        avatarImg.style.display = 'block';
        avatarFallback.style.display = 'none';

        avatarImg.onerror = function() {
            if (this.src !== fallbackUrl) {
                this.src = fallbackUrl;
            } else {
                this.style.display = 'none';
                avatarFallback.style.display = 'block';
            }
        };
    }

    calculateExpStage(Number(player.points));
}

function calculateExpStage(currentExp) {
    let currentStage = EXP_STAGES[0];
    let nextStage = EXP_STAGES[1];

    for (let i = 0; i < EXP_STAGES.length; i++) {
        if (currentExp >= EXP_STAGES[i].minPoints) {
            currentStage = EXP_STAGES[i];
            nextStage = EXP_STAGES[i + 1] || EXP_STAGES[i];
        }
    }

    const isMaxLevel = currentStage === nextStage;
    const stageTotalExpNeeded = nextStage.minPoints - currentStage.minPoints;
    const expGainedInStage = Math.max(0, currentExp - currentStage.minPoints);
    const expNeeded = isMaxLevel ? 0 : Math.max(0, nextStage.minPoints - currentExp);
    const pct = isMaxLevel ? 100 : Math.min(100, Math.floor((expGainedInStage / stageTotalExpNeeded) * 100));

    document.getElementById('current-stage-title').innerText = `当前段位：${currentStage.name}`;
    document.getElementById('next-stage-title').innerText = isMaxLevel ? `🏆 已达巅峰` : `下一段位：${nextStage.name}`;

    document.getElementById('exp-bar-fill').style.width = `${pct}%`;
    document.getElementById('exp-current-text').innerText = `当前 EXP: ${currentExp.toLocaleString()} PTS`;
    document.getElementById('exp-target-text').innerText = isMaxLevel ? `MAX` : `下一等级目标: ${nextStage.minPoints.toLocaleString()} PTS`;

    document.getElementById('exp-stage-total').innerText = `${stageTotalExpNeeded.toLocaleString()} PTS`;
    document.getElementById('exp-needed').innerText = `${expNeeded.toLocaleString()} PTS`;
    document.getElementById('exp-pct').innerText = `${pct}%`;
}

async function fetchRecentActivity(steamId) {
    const box = document.getElementById('recent-activity-box');
    const list = document.getElementById('recent-activity-list');
    if (!box || !list) return;

    list.innerHTML = '<div style="color:var(--text-secondary); font-size:0.9rem;">正在拉取最新通关动态...</div>';
    box.style.display = 'block';

    // 定义多重 API 尝试策略，确保最大化兼容性
    const apiEndpoints = [
        `https://kztimerglobal.com/api/v2.0/records/recent?steamid64=${steamId}&limit=5&stage=0`,
        `https://kztimerglobal.com/api/v2.0/records/top?steamid64=${steamId}&limit=5&stage=0`
    ];

    let records = [];
    let fetchSuccess = false;

    for (const url of apiEndpoints) {
        try {
            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data) && data.length > 0) {
                    records = data;
                    fetchSuccess = true;
                    break;
                }
            }
        } catch (e) {
            console.warn(`请求 ${url} 失败:`, e);
        }
    }

    if (!fetchSuccess || records.length === 0) {
        list.innerHTML = '<div style="color:var(--text-secondary); font-size:0.9rem;">暂无近期通关纪录或 Global 接口暂未响应</div>';
        return;
    }

    // ⏱️ 按时间戳排序，保证最新完成的在前面
    records.sort((a, b) => new Date(b.created_at || b.updated_at || 0) - new Date(a.created_at || a.updated_at || 0));

    // 只截取前 5 条展示
    const displayRecords = records.slice(0, 5);

    list.innerHTML = displayRecords.map(r => {
        const minutes = Math.floor(r.time / 60);
        const seconds = (r.time % 60).toFixed(2);
        const formattedTime = minutes > 0 
            ? `${minutes}:${seconds < 10 ? '0' : ''}${seconds}` 
            : `${seconds}s`;

        const modeTag = r.teleports > 0 
            ? `<span style="background:rgba(30,144,255,0.2); color:#1e90ff; padding:2px 6px; border-radius:4px; font-size:0.75rem;">KZT (${r.teleports} TP)</span>`
            : `<span style="background:rgba(255,71,87,0.2); color:#ff4757; padding:2px 6px; border-radius:4px; font-size:0.75rem;">PRO</span>`;

        const rawDate = r.created_at || r.updated_at;
        let dateStr = '最近记录';
        if (rawDate) {
            const d = new Date(rawDate);
            if (!isNaN(d.getTime())) {
                dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
            }
        }

        return `
            <div style="background:rgba(255,255,255,0.03); border:1px solid var(--border-color); padding:12px 16px; border-radius:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <div>
                    <div style="font-weight:700; color:#fff; font-size:0.95rem;">
                        🗺️ ${r.map_name || 'Unknown Map'} ${modeTag}
                    </div>
                    <div style="font-size:0.75rem; color:var(--text-secondary); margin-top:4px;">
                        📅 ${dateStr}
                    </div>
                </div>
                <div style="text-align:right;">
                    <div style="font-family:monospace; font-weight:800; color:#2ed573; font-size:1.05rem;">⏱️ ${formattedTime}</div>
                    <div style="font-size:0.8rem; color:#ffa502; font-weight:700; margin-top:2px;">+${r.points || 0} PTS</div>
                </div>
            </div>
        `;
    }).join('');
}

// 🔗 一键复制个人战绩链接
function copyShareLink() {
    const steamId = document.getElementById('profile-steam-id').value.trim();
    if (!steamId) return;

    const shareUrl = `${window.location.origin}${window.location.pathname}?steamid=${steamId}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
        alert('📋 个人战绩主页链接已复制到剪贴板！');
    }).catch(() => {
        prompt('请手动复制你的个人链接：', shareUrl);
    });
}