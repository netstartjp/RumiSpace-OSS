import React, { useState, useEffect, useCallback } from 'react';
import axios from '../axiosConfig'; // 設定済みのaxiosインスタンスを使用

const AccountBattle = () => {
  const [gameStatus, setGameStatus] = useState(null);
  const [players, setPlayers] = useState([]); // ?????state: ???????????????
  const [isLoading, setIsLoading] = useState(true);
  const [isFortifying, setIsFortifying] = useState(false);
  const [isAttacking, setIsAttacking] = useState(false); // ??????????????
  const [isRebelling, setIsRebelling] = useState(false); // ???????????????
  const [isReleasing, setIsReleasing] = useState(false);
  const [isSurrendering, setIsSurrendering] = useState(false);
  const [error, setError] = useState('');

  const fetchStatus = useCallback(async () => {
    try {
      const response = await axios.get('/api/game/status');
      setGameStatus(response.data);
      setError('');
    } catch (err) {
      setError('ゲーム情報の取得に失敗しました。');
      console.error(err);
      throw err; // エラーを上位に伝播
    }
  }, []);

  const fetchPlayers = useCallback(async () => {
    try {
      const response = await axios.get('/api/game/players');
      setPlayers(response.data);
      setError('');
    } catch (err) {
      setError('プレイヤーリストの取得に失敗しました。');
      console.error(err);
      throw err; // エラーを上位に伝播
    }
  }, []);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        await Promise.all([fetchStatus(), fetchPlayers()]);
      } catch (err) {
        // エラーは各fetch関数内でセットされるため、ここでは何もしない
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, [fetchStatus, fetchPlayers]);

  const handleJoinGame = async () => {
    try {
      const response = await axios.post('/api/game/join');
      alert(response.data.message);
      // 参加後に両方の情報を再取得
      await Promise.all([fetchStatus(), fetchPlayers()]);
    } catch (err) {
      alert(err.response?.data?.message || 'ゲームへの参加に失敗しました。');
      console.error(err);
    }
  };

  const handleFortify = async () => {
    setIsFortifying(true);
    try {
      const response = await axios.post('/api/game/fortify');
      alert(`強化成功！城壁レベルが ${response.data.new_level} になりました。`);
      fetchStatus(); // ステータスを再取得して画面を更新 (playersは変化しないためfetchPlayersは不要)
    } catch (err) {
      alert(err.response?.data?.message || '強化に失敗しました。');
      console.error(err);
    } finally {
      setIsFortifying(false);
    }
  };

  const handleRebel = async () => {
    const wager = prompt('反乱に賭けるZSCoin額を入力してください（最低1 ZSCoin）:');
    const wagerZSCoin = parseInt(wager);
    if (isNaN(wagerZSCoin) || wagerZSCoin < 1) {
      alert('無効な賭け金です。最低1 ZSCoinが必要です。');
      return;
    }
    if (!window.confirm(`本当に反乱しますか？賭け金: ${wagerZSCoin} ZSCoin`)) return;
    setIsRebelling(true);
    try {
      const response = await axios.post('/api/game/rebel', { wager_zscoin: wagerZSCoin });
      const { message, result, rebel_power, defense_power } = response.data;
      if (result === 'win') {
        alert(`${message}\nあなたの反乱力: ${rebel_power}\n防御力: ${defense_power}`);
      } else {
        alert(`${message}\nあなたの反乱力: ${rebel_power}\n防御力: ${defense_power}`);
      }
      await fetchStatus();
    } catch (err) {
      alert(err.response?.data?.message || '反乱に失敗しました。');
      console.error(err);
    } finally {
      setIsRebelling(false);
    }
  };

  // ★攻撃処理


  const handleReleaseTerritory = async (vassalId, vassalName) => {
    if (!window.confirm(`${vassalName || `ID: ${vassalId}`} を解放しますか？`)) return;
    setIsReleasing(true);
    try {
      const response = await axios.post('/api/game/territories/release', { vassal_id: vassalId });
      alert(response.data.message || '領土を手放しました。');
      await Promise.all([fetchStatus(), fetchPlayers()]);
    } catch (err) {
      alert(err.response?.data?.message || '領土の解放に失敗しました。');
      console.error(err);
    } finally {
      setIsReleasing(false);
    }
  };

  const handleSurrender = async (lordId, lordName) => {
    if (!window.confirm(`${lordName || `ID: ${lordId}`} に降伏しますか？`)) return;
    setIsSurrendering(true);
    try {
      const response = await axios.post('/api/game/surrender', { lord_user_id: lordId });
      alert(response.data.message || '降伏しました。');
      await Promise.all([fetchStatus(), fetchPlayers()]);
    } catch (err) {
      alert(err.response?.data?.message || '降伏に失敗しました。');
      console.error(err);
    } finally {
      setIsSurrendering(false);
    }
  };

  const handleAttack = async (targetUserId, targetUsername) => {
    const wager = prompt(`${targetUsername} へ攻撃します。投入するZSCoin (軍資金) を入力してください (最低3 ZSCoin):`);
    const wagerZSCoin = parseInt(wager);

    if (isNaN(wagerZSCoin) || wagerZSCoin < 3) {
      alert('無効な軍資金です。最低3 ZSCoinが必要です。');
      return;
    }

    setIsAttacking(true);
    try {
      const response = await axios.post('/api/game/attack', {
        target_user_id: targetUserId,
        wager_zscoin: wagerZSCoin,
      });

      const { message, result, attack_power, defense_power, loot } = response.data;
      let alertMessage = `攻撃結果: ${message}\nあなたの攻撃力: ${attack_power}, 相手の防御力: ${defense_power}`;
      if (result === 'win') {
        alertMessage += `\n勝利しました！${loot > 0 ? `${loot} ZSCoin を略奪しました。` : '略奪はありませんでした。'}`;
      } else {
        alertMessage += `\n敗北しました。軍資金 ${wagerZSCoin} ZSCoin は没収されました。`;
      }
      alert(alertMessage);

      // 攻撃結果を反映するため、ステータスとプレイヤーリストを再取得
      await Promise.all([fetchStatus(), fetchPlayers()]);
    } catch (err) {
      alert(err.response?.data?.message || '攻撃に失敗しました。');
      console.error(err);
    } finally {
      setIsAttacking(false);
    }
  };

  if (isLoading) {
    return <div>ローディング中...</div>;
  }

  if (error) {
    return <div>{error}</div>;
  }

  if (!gameStatus || !gameStatus.hasJoined) {
    return (
      <div style={{ padding: '20px', border: '1px solid #ccc', borderRadius: '8px' }}>
        <h2>アカウント合戦</h2>
        <p>他のプレイヤーの領地（アカウント）を奪い合い、天下統一を目指せ！</p>
        <p>参加は無料です。参加ボーナスとして <strong>5 ZSCoin</strong> が付与されます。</p>
        <button onClick={handleJoinGame}>参戦する</button>
      </div>
    );
  }

  // --- 参加済みのユーザー向けダッシュボード ---
  const fortificationCost = gameStatus.profile.fortification_level * 10;
  const surrenderCandidates = players.filter(
    player => !gameStatus.territories.some(t => t.vassal_id === player.user_id)
  );

  return (
    <div style={{ padding: '20px' }}>
      <h2>アカウント合戦 - ダッシュボード</h2>

      <h4>基本情報</h4>
      <ul>
        <li>城壁レベル: {gameStatus.profile.fortification_level}</li>
        <li>最終アクティブ: {new Date(gameStatus.profile.last_active_at).toLocaleString('ja-JP')}</li>
      </ul>

      <div style={{ border: '1px solid #555', padding: '10px', borderRadius: '4px', marginTop: '20px' }}>
        <h4>軍備強化</h4>
        <p>次のレベルへの強化コスト: <strong>{fortificationCost} ZSCoin</strong></p>
        <button onClick={handleFortify} disabled={isFortifying}>
          {isFortifying ? '強化中...' : '城壁を強化する'}
        </button>
      </div>

      <h4 style={{ marginTop: '30px' }}>攻撃対象候補</h4>
      {players.length > 0 ? (
        <ul>
          {players.map(player => (
            <li key={player.user_id}>
              {player.username} (城壁Lv: {player.fortification_level}) <button onClick={() => handleAttack(player.user_id, player.username)} disabled={isAttacking}>
                {isAttacking ? '攻撃中...' : '攻撃'}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>現在、攻撃可能なプレイヤーはいません。</p>
      )}

      <h4 style={{ marginTop: '30px' }}>支配中の領土 ({gameStatus.territories.length}件)</h4>
      {gameStatus.territories.length > 0 ? (
        <ul>
          {gameStatus.territories.map(t => (
            <li key={t.id}>
              除嵜: {t.vassal_username || `ID: ${t.vassal_id}`}
              <button onClick={() => handleReleaseTerritory(t.vassal_id, t.vassal_username)} disabled={isReleasing}>
                {isReleasing ? '解放中...' : '手放す'}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>現在、支配している領土はありません。</p>
      )}

      <h4>宗主国</h4>
      {gameStatus.vassalOf ? (
        <div>
          <p>現在、{gameStatus.vassalOf.lord_username || `ID: ${gameStatus.vassalOf.lord_id}`} の属国です。</p>
          <button onClick={handleRebel} disabled={isRebelling}>
            {isRebelling ? '反乱中...' : '反乱して独立する'}
          </button>
        </div>
      ) : (
        <p>あなたは独立国です。</p>
      )}


      <h4 style={{ marginTop: '20px' }}>降伏（支配される）</h4>
      {gameStatus.vassalOf ? (
        <p>すでに属国のため、降伏はできません。</p>
      ) : (
        <div>
          {surrenderCandidates.length > 0 ? (
            <ul>
              {surrenderCandidates.map(player => (
                <li key={`surrender-${player.user_id}`}>
                  {player.username} (城壁Lv: {player.fortification_level})
                  <button onClick={() => handleSurrender(player.user_id, player.username)} disabled={isSurrendering}>
                    {isSurrendering ? '降伏中...' : '降伏する'}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>降伏できるプレイヤーがいません。</p>
          )}
        </div>
      )}

      <h4>同盟 ({gameStatus.alliances.length}件)</h4>
      {gameStatus.alliances.length > 0 ? (
        <ul>
          {gameStatus.alliances.map(a => (
            <li key={a.id}>
              {a.user_1_username || `ID: ${a.user_id_1}`} / {a.user_2_username || `ID: ${a.user_id_2}`} (status: {a.status})
            </li>
          ))}
        </ul>
      ) : (
        <p>同盟はありません。</p>
      )}
    </div>
  );
};

export default AccountBattle;
