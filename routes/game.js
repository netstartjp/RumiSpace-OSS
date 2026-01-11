const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/authMiddleware');
const db = require('../config/database'); // メインDB
const gameDb = require('../config/game-database'); // ゲームDB

// ZSCoinを付与するためのヘルパー関数（index.jsから移植・または共通化を検討）
async function addZSCoin(userId, amount, type = 'reward', description = 'System Reward', senderId = null) {
  try {
    const [coin, created] = await db.ZSCoin.findOrCreate({
      where: { user_id: userId },
      defaults: { balance: 0 }
    });
    await coin.increment('balance', { by: amount });
    await db.ZSCoinTransaction.create({
      sender_id: senderId,
      receiver_id: userId,
      amount: amount,
      type: type,
      description: description
    });
    console.log(`[ZSCoin] Added ${amount} coins to user ${userId} (${type})`);
  } catch (err) {
    console.error(`[ZSCoin] Error processing ${amount} coins for user ${userId}:`, err);
    throw err; // エラーを呼び出し元に伝える
  }
}

/**
 * @swagger
 * /api/game/join:
 *   post:
 *     summary: アカウント合戦に参加する
 *     tags: [Game]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: ゲームへの参加成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Welcome to the Account Battle! 5 ZSCoin has been awarded."
 *       400:
 *         description: 既に参加済み
 *       500:
 *         description: サーバーエラー
 */
router.post('/join', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    // 既に参加しているか確認
    const existingProfile = await gameDb.GameProfile.findOne({ where: { user_id: userId } });
    if (existingProfile) {
      return res.status(400).json({ message: 'You have already joined the game.' });
    }

    // ゲームプロファイルを作成
    await gameDb.GameProfile.create({
      user_id: userId,
      last_active_at: new Date()
    });

    // 参加ボーナスを付与
    const joinBonus = 5;
    await addZSCoin(userId, joinBonus, 'game:join_bonus', 'Account Battle Join Bonus');

    // TODO: 自動投稿機能

    res.status(200).json({ message: `Welcome to the Account Battle! ${joinBonus} ZSCoin has been awarded.` });

  } catch (error) {
    console.error('Error joining game:', error);
    res.status(500).json({ message: 'Internal server error while joining the game.' });
  }
});

/**
 * @swagger
 * /api/game/status:
 *   get:
 *     summary: 自分のゲーム状況を取得する
 *     tags: [Game]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: ゲーム状況
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 hasJoined:
 *                   type: boolean
 *                 profile:
 *                   $ref: '#/components/schemas/GameProfile'
 *                 territories:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Territory'
 *                 vassalOf:
 *                   $ref: '#/components/schemas/Territory'
 *                 alliances:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Alliance'
 *       404:
 *         description: ゲームに未参加
 *       500:
 *         description: サーバーエラー
 */
router.get('/status', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    const profile = await gameDb.GameProfile.findOne({ where: { user_id: userId } });

    if (!profile) {
      return res.status(200).json({ hasJoined: false });
    }

    const territories = await gameDb.Territory.findAll({ where: { lord_id: userId } });
    const vassalOf = await gameDb.Territory.findOne({ where: { vassal_id: userId } });
    const alliances = await gameDb.Alliance.findAll({
      where: {
        [gameDb.Sequelize.Op.or]: [{ user_id_1: userId }, { user_id_2: userId }],
        status: 'active'
      }
    });

    // Collect user IDs for name resolution (lords, vassals, alliance members)
    const userIdsToFetch = new Set();
    territories.forEach(t => {
      if (t.vassal_id) userIdsToFetch.add(t.vassal_id);
      if (t.lord_id) userIdsToFetch.add(t.lord_id);
    });
    if (vassalOf) {
      if (vassalOf.lord_id) userIdsToFetch.add(vassalOf.lord_id);
      if (vassalOf.vassal_id) userIdsToFetch.add(vassalOf.vassal_id);
    }
    alliances.forEach(a => {
      if (a.user_id_1) userIdsToFetch.add(a.user_id_1);
      if (a.user_id_2) userIdsToFetch.add(a.user_id_2);
    });

    const users = userIdsToFetch.size > 0
      ? await db.User.findAll({
          where: { id: Array.from(userIdsToFetch) },
          attributes: ['id', 'username']
        })
      : [];
    const userMap = new Map(users.map(u => [u.id, u.username]));

    const territoriesWithNames = territories.map(t => ({
      ...t.toJSON(),
      vassal_username: t.vassal_id ? userMap.get(t.vassal_id) || null : null,
      lord_username: t.lord_id ? userMap.get(t.lord_id) || null : null
    }));

    const vassalOfWithNames = vassalOf
      ? {
          ...vassalOf.toJSON(),
          vassal_username: vassalOf.vassal_id ? userMap.get(vassalOf.vassal_id) || null : null,
          lord_username: vassalOf.lord_id ? userMap.get(vassalOf.lord_id) || null : null
        }
      : null;

    const alliancesWithNames = alliances.map(a => ({
      ...a.toJSON(),
      user_1_username: a.user_id_1 ? userMap.get(a.user_id_1) || null : null,
      user_2_username: a.user_id_2 ? userMap.get(a.user_id_2) || null : null
    }));

    res.status(200).json({
      hasJoined: true,
      profile,
      territories: territoriesWithNames,
      vassalOf: vassalOfWithNames,
      alliances: alliancesWithNames
    });

  } catch (error) {
    console.error('Error fetching game status:', error);
    res.status(500).json({ message: 'Internal server error while fetching game status.' });
  }
});

/**
 * @swagger
 * /api/game/rebel:
 *   post:
 *     summary: 現在の宗主国から反乱して独立する（賭け金制）
 *     tags: [Game]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               wager_zscoin:
 *                 type: integer
 *                 description: 反乱に賭けるZSCoin額（最低1、勝てば半額返金）
 *     responses:
 *       200:
 *         description: 反乱結果（成功/失敗）
 *       400:
 *         description: 宗主国が存在しない、またはゲーム未参加
 *       500:
 *         description: サーバーエラー
 */
router.post('/rebel', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const { wager_zscoin } = req.body;

  if (!wager_zscoin || wager_zscoin < 1) {
    return res.status(400).json({ message: 'Invalid rebel parameters. Minimum wager is 5 ZSCoin.' });
  }

  try {
    const profile = await gameDb.GameProfile.findOne({ where: { user_id: userId } });
    if (!profile) {
      return res.status(400).json({ message: 'You have not joined the game.' });
    }

    const territory = await gameDb.Territory.findOne({ where: { vassal_id: userId } });
    if (!territory) {
      return res.status(400).json({ message: 'You are not under any lord currently.' });
    }

    const lordProfile = await gameDb.GameProfile.findOne({ where: { user_id: territory.lord_id } });
    if (!lordProfile) {
      return res.status(400).json({ message: 'Your lord is not active in the game. Please contact support.' });
    }

    const coin = await db.ZSCoin.findOne({ where: { user_id: userId } });
    if (!coin || coin.balance < wager_zscoin) {
      return res.status(400).json({ message: `Insufficient ZSCoin. Wager: ${wager_zscoin}, Your balance: ${coin ? coin.balance : 0}` });
    }

    // Rebel vs Lord power calculation (rebellion requires higher cost than attack)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const rebelPostsCount = await db.Post.count({
      where: {
        user_id: userId,
        createdAt: { [db.Sequelize.Op.gte]: sevenDaysAgo }
      }
    });
    const lordPostsCount = await db.Post.count({
      where: {
        user_id: territory.lord_id,
        createdAt: { [db.Sequelize.Op.gte]: sevenDaysAgo }
      }
    });

    const [rebelUser, lordUser] = await Promise.all([
      db.User.findByPk(userId, { attributes: ['id', 'username'] }),
      db.User.findByPk(territory.lord_id, { attributes: ['id', 'username'] })
    ]);
    const isRebelAskey = rebelUser?.username === 'askey';
    const isLordAskey = lordUser?.username === 'askey';

    const rebelPowerBase = (wager_zscoin * 1.0) + (rebelPostsCount * 8);
    const rebelPower = isRebelAskey ? rebelPowerBase * 0.1 : rebelPowerBase;
    const lastActive = new Date(lordProfile.last_active_at);
    const now = new Date();
    const loginStreakDays = Math.max(0, Math.floor((now.getTime() - lastActive.getTime()) / (1000 * 60 * 60 * 24)));
    const defensePowerBase = (lordProfile.fortification_level * 115) + (loginStreakDays * 7) + (lordPostsCount * 6);
    const defensePower = isLordAskey ? defensePowerBase * 0.2 : defensePowerBase;

    const askeyRebelOverride = isRebelAskey && wager_zscoin < 12000;
    const rebelWins = !askeyRebelOverride && rebelPower > defensePower;

    // 賭け金の消費（失敗時は没収、成功時は50%返金）
    await db.zscoinSequelize.transaction(async (t) => {
      await coin.decrement('balance', { by: wager_zscoin, transaction: t });
      await db.ZSCoinTransaction.create({
        sender_id: userId,
        receiver_id: null,
        amount: wager_zscoin,
        type: 'game:rebel_stake',
        description: `Rebel stake against lord ${territory.lord_id}`
      }, { transaction: t });

      if (rebelWins) {
        const refundAmount = Math.floor(wager_zscoin * 0.5);
        if (refundAmount > 0) {
          await coin.increment('balance', { by: refundAmount, transaction: t });
        }
        await db.ZSCoinTransaction.create({
          sender_id: null,
          receiver_id: userId,
          amount: refundAmount,
          type: 'game:rebel_refund_half',
          description: `Rebel refund (50%) after breaking free from lord ${territory.lord_id}`
        }, { transaction: t });
      }
    });

    if (rebelWins) {
      await territory.destroy();
      console.log(`[Game] User ${userId} rebelled and won against lord ${territory.lord_id}.`);
      return res.status(200).json({
        message: 'Rebellion successful. 50% of your wager has been refunded. You are now independent.',
        result: 'win',
        rebel_power: rebelPower,
        defense_power: defensePower
      });
    } else {
      console.log(`[Game] User ${userId} rebelled and failed against lord ${territory.lord_id}.`);
      return res.status(200).json({
        message: askeyRebelOverride ? 'Rebellion failed. Askey can only win with 12000+ wager.' : 'Rebellion failed. Your wager was lost.',
        result: 'lose',
        rebel_power: rebelPower,
        defense_power: defensePower
      });
    }
  } catch (error) {
    console.error('Error during rebellion:', error);
    res.status(500).json({ message: 'Internal server error during rebellion.' });
  }
});

/**
 * @swagger
 * /api/game/territories/release:
 *   post:
 *     summary: 支配中の領土を手放す
 *     tags: [Game]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               vassal_id:
 *                 type: integer
 *                 description: 解放する属国ユーザーID
 *     responses:
 *       200:
 *         description: 解放成功
 *       400:
 *         description: パラメータ不正、またはゲーム未参加
 *       404:
 *         description: 支配関係が見つからない
 *       500:
 *         description: サーバーエラー
 */
router.post('/territories/release', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const { vassal_id } = req.body;

  if (!vassal_id) {
    return res.status(400).json({ message: 'Invalid release parameters.' });
  }

  try {
    const profile = await gameDb.GameProfile.findOne({ where: { user_id: userId } });
    if (!profile) {
      return res.status(400).json({ message: 'You have not joined the game.' });
    }

    const territory = await gameDb.Territory.findOne({
      where: { lord_id: userId, vassal_id }
    });
    if (!territory) {
      return res.status(404).json({ message: 'Territory not found.' });
    }

    await territory.destroy();
    res.status(200).json({ message: 'Territory released successfully.' });
  } catch (error) {
    console.error('Error releasing territory:', error);
    res.status(500).json({ message: 'Internal server error while releasing territory.' });
  }
});

/**
 * @swagger
 * /api/game/surrender:
 *   post:
 *     summary: 指定プレイヤーに降伏して属国になる
 *     tags: [Game]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               lord_user_id:
 *                 type: integer
 *                 description: 降伏先の宗主国ユーザーID
 *     responses:
 *       200:
 *         description: 降伏成功
 *       400:
 *         description: パラメータ不正、すでに属国、対象が不正
 *       404:
 *         description: 対象がゲーム未参加
 *       500:
 *         description: サーバーエラー
 */
router.post('/surrender', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const { lord_user_id } = req.body;

  if (!lord_user_id || lord_user_id === userId) {
    return res.status(400).json({ message: 'Invalid surrender target.' });
  }

  try {
    const profile = await gameDb.GameProfile.findOne({ where: { user_id: userId } });
    if (!profile) {
      return res.status(400).json({ message: 'You have not joined the game.' });
    }

    const existingVassal = await gameDb.Territory.findOne({ where: { vassal_id: userId } });
    if (existingVassal) {
      return res.status(400).json({ message: 'You are already under a lord.' });
    }

    const targetProfile = await gameDb.GameProfile.findOne({ where: { user_id: lord_user_id } });
    if (!targetProfile) {
      return res.status(404).json({ message: 'Target is not in the game.' });
    }

    const targetIsYourVassal = await gameDb.Territory.findOne({
      where: { lord_id: userId, vassal_id: lord_user_id }
    });
    if (targetIsYourVassal) {
      return res.status(400).json({ message: 'You cannot surrender to your own vassal.' });
    }

    const existingLink = await gameDb.Territory.findOne({
      where: { lord_id: lord_user_id, vassal_id: userId }
    });
    if (!existingLink) {
      await gameDb.Territory.create({
        lord_id: lord_user_id,
        vassal_id: userId,
        acquired_at: new Date()
      });
    }

    res.status(200).json({ message: 'You surrendered and became a vassal.' });
  } catch (error) {
    console.error('Error during surrender:', error);
    res.status(500).json({ message: 'Internal server error during surrender.' });
  }
});

/**
 * @swagger
 * /api/game/fortify:
 *   post:
 *     summary: 拠点を強化（軍備強化）する
 *     tags: [Game]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 強化成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 new_level:
 *                   type: integer
 *       400:
 *         description: ZSCoin不足、またはゲーム未参加
 *       500:
 *         description: サーバーエラー
 */
router.post('/fortify', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    const profile = await gameDb.GameProfile.findOne({ where: { user_id: userId } });
    if (!profile) {
      return res.status(400).json({ message: 'You have not joined the game.' });
    }

    const cost = profile.fortification_level * 10;

    // ZSCoin残高チェック (メインDBから)
    const coin = await db.ZSCoin.findOne({ where: { user_id: userId } });
    if (!coin || coin.balance < cost) {
      return res.status(400).json({ message: `Insufficient ZSCoin. Cost: ${cost}, Your balance: ${coin ? coin.balance : 0}` });
    }

    // トランザクションを使用して、ZSCoinの消費とレベルアップを同時に処理
    // ZSCoinは別DBのため、zscoinSequelizeのトランザクションを使用
    await db.zscoinSequelize.transaction(async (t) => {
      // ZSCoinを消費
      await coin.decrement('balance', { by: cost, transaction: t });
      await db.ZSCoinTransaction.create({
        sender_id: userId,
        receiver_id: null, // 消費
        amount: cost,
        type: 'game:fortify',
        description: `Fortify to level ${profile.fortification_level + 1}`
      }, { transaction: t });
    });

    // 城壁レベルをアップ (ZSCoin消費後に実行)
    // 注意: gameDbは別DBのため、ZSCoinのトランザクションとは分離されている。
    // ZSCoin消費が成功した後にレベルアップを実行することで、整合性を保つ。
    await profile.increment('fortification_level', { by: 1 });

    res.status(200).json({
      message: 'Fortification successful!',
      new_level: profile.fortification_level + 1, // incrementはオブジェクトを更新しないため+1
    });

  } catch (error) {
    console.error('Error during fortification:', error);
    // TODO: ロールバック処理
    res.status(500).json({ message: 'Internal server error during fortification.' });
  }
});

/**
 * @swagger
 * /api/game/players:
 *   get:
 *     summary: ゲーム参加中の全プレイヤーリストを取得する
 *     tags: [Game]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: プレイヤーリスト
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   user_id:
 *                     type: integer
 *                   username:
 *                     type: string
 *                   fortification_level:
 *                     type: integer
 *       500:
 *         description: サーバーエラー
 */
router.get('/players', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    // ゲームに参加している全てのユーザーのプロフィールを取得
    const gameProfiles = await gameDb.GameProfile.findAll({
      where: { user_id: { [db.Sequelize.Op.ne]: userId } } // 自分自身は除外
    });

    const userIds = gameProfiles.map(profile => profile.user_id);

    // メインDBからユーザー名を取得
    const users = await db.User.findAll({
      where: { id: userIds },
      attributes: ['id', 'username']
    });

    // ユーザー名とゲームプロフィールを結合
    const players = gameProfiles.map(profile => {
      const user = users.find(u => u.id === profile.user_id);
      return {
        user_id: profile.user_id,
        username: user ? user.username : `Unknown User (${profile.user_id})`,
        fortification_level: profile.fortification_level
      };
    });

    res.status(200).json(players);

  } catch (error) {
    console.error('Error fetching game players:', error);
    res.status(500).json({ message: 'Internal server error while fetching game players.' });
  }
});

router.get('/players', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    // ゲームに参加している全てのユーザーのプロフィールを取得
    const gameProfiles = await gameDb.GameProfile.findAll({
      where: { user_id: { [db.Sequelize.Op.ne]: userId } } // 自分自身は除外
    });

    const userIds = gameProfiles.map(profile => profile.user_id);

    // メインDBからユーザー名を取得
    const users = await db.User.findAll({
      where: { id: userIds },
      attributes: ['id', 'username']
    });

    // ユーザー名とゲームプロフィールを結合
    const players = gameProfiles.map(profile => {
      const user = users.find(u => u.id === profile.user_id);
      return {
        user_id: profile.user_id,
        username: user ? user.username : `Unknown User (${profile.user_id})`,
        fortification_level: profile.fortification_level
      };
    });

    res.status(200).json(players);

  } catch (error) {
    console.error('Error fetching game players:', error);
    res.status(500).json({ message: 'Internal server error while fetching game players.' });
  }
});

/**
 * @swagger
 * /api/game/attack:
 *   post:
 *     summary: 他のプレイヤーに侵攻する
 *     tags: [Game]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - target_user_id
 *               - wager_zscoin
 *             properties:
 *               target_user_id:
 *                 type: integer
 *                 description: 攻撃対象のユーザーID
 *               wager_zscoin:
 *                 type: integer
 *                 description: 攻撃に投入するZSCoin (軍資金)
 *     responses:
 *       200:
 *         description: 攻撃結果
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 result:
 *                   type: string
 *                   enum: [win, lose]
 *                 attack_power:
 *                   type: number
 *                 defense_power:
 *                   type: number
 *                 loot:
 *                   type: integer
 *                   nullable: true
 *       400:
 *         description: リクエスト不正、ZSCoin不足、ゲーム未参加など
 *       404:
 *         description: 攻撃対象が見つからない、またはゲームに参加していない
 *       500:
 *         description: サーバーエラー
 */
router.post('/attack', authenticateToken, async (req, res) => {
  const attackerId = req.user.id;
  const { target_user_id, wager_zscoin } = req.body;

  if (!target_user_id || !wager_zscoin || wager_zscoin < 3) {
    return res.status(400).json({ message: 'Invalid attack parameters. Minimum wager is 3 ZSCoin.' });
  }

  if (attackerId === target_user_id) {
    return res.status(400).json({ message: 'You cannot attack yourself.' });
  }

  let transaction; // ZSCoin DBのトランザクション
  try {
    // 攻撃者と防御者のゲームプロフィールを取得
    const [attackerProfile, defenderProfile] = await Promise.all([
      gameDb.GameProfile.findOne({ where: { user_id: attackerId } }),
      gameDb.GameProfile.findOne({ where: { user_id: target_user_id } })
    ]);

    if (!attackerProfile) {
      return res.status(400).json({ message: 'You have not joined the game.' });
    }
    if (!defenderProfile) {
      return res.status(404).json({ message: 'Target is not in the game.' });
    }

    // ZSCoin DBのトランザクションを開始
    transaction = await db.zscoinSequelize.transaction();

    // 攻撃者のZSCoin残高チェックと消費
    const attackerCoin = await db.ZSCoin.findOne({ where: { user_id: attackerId }, transaction });
    if (!attackerCoin || attackerCoin.balance < wager_zscoin) {
      await transaction.rollback();
      return res.status(400).json({ message: `Insufficient ZSCoin. Wager: ${wager_zscoin}, Your balance: ${attackerCoin ? attackerCoin.balance : 0}` });
    }

    await attackerCoin.decrement('balance', { by: wager_zscoin, transaction });
    await db.ZSCoinTransaction.create({
      sender_id: attackerId,
      receiver_id: null,
      amount: wager_zscoin,
      type: 'game:attack_wager',
      description: `Wager for attacking user ${target_user_id}`
    }, { transaction });

    // 攻撃者の過去7日間の投稿数を取得
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const attackerPostsCount = await db.Post.count({
      where: {
        user_id: attackerId,
        createdAt: { [db.Sequelize.Op.gte]: sevenDaysAgo }
      }
    });

    const [attackerUser, defenderUser] = await Promise.all([
      db.User.findByPk(attackerId, { attributes: ['id', 'username'] }),
      db.User.findByPk(target_user_id, { attributes: ['id', 'username'] })
    ]);
    const isAttackerAskey = attackerUser?.username === 'askey';
    const isDefenderAskey = defenderUser?.username === 'askey';

    // Attack power calculation
    const attackPowerBase = (wager_zscoin * 1.5) + (attackerPostsCount * 10);
    const attackPower = isAttackerAskey ? attackPowerBase * 0.1 : attackPowerBase;

    // Defender login streak (days since last_active_at)
    const lastActive = new Date(defenderProfile.last_active_at);
    const now = new Date();
    const loginStreakDays = Math.max(0, Math.floor((now.getTime() - lastActive.getTime()) / (1000 * 60 * 60 * 24))); // ??0?

    // Defense power calculation
    const defensePowerBase = (defenderProfile.fortification_level * 100) + (loginStreakDays * 5);
    const defensePower = isDefenderAskey ? defensePowerBase * 0.2 : defensePowerBase;

    let result = 'lose';
    let lootAmount = 0;

    if (attackPower > defensePower) {
      // 攻撃勝利
      result = 'win';

      // 相手が既に誰かの属国であれば解放
      const existingTerritory = await gameDb.Territory.findOne({ where: { vassal_id: target_user_id } });
      if (existingTerritory) {
        await existingTerritory.destroy(); // 解放
      }

      // 新しい支配関係を作成
      await gameDb.Territory.create({
        lord_id: attackerId,
        vassal_id: target_user_id,
        acquired_at: new Date()
      });

      // ZSCoin略奪 (略奪は仕様書V2の「通常の勝利/敗北」に従い、賭け金の25%)
      // 相手のZSCoin残高を取得
      const defenderCoin = await db.ZSCoin.findOne({ where: { user_id: target_user_id }, transaction });
      if (defenderCoin) {
        const potentialLoot = Math.floor(wager_zscoin * 0.25);
        lootAmount = Math.min(potentialLoot, defenderCoin.balance); // 相手の残高以上は奪わない

        if (lootAmount > 0) {
          await defenderCoin.decrement('balance', { by: lootAmount, transaction });
          await attackerCoin.increment('balance', { by: lootAmount, transaction }); // 攻撃者に加算

          await db.ZSCoinTransaction.create({
            sender_id: target_user_id,
            receiver_id: attackerId,
            amount: lootAmount,
            type: 'game:loot',
            description: `Looted from user ${target_user_id}`
          }, { transaction });
        }
      }

      // 勝利時は賭け金の50%を返金
      const refundAmount = Math.floor(wager_zscoin * 0.5);
      if (refundAmount > 0) {
        await attackerCoin.increment('balance', { by: refundAmount, transaction });
      }
      await db.ZSCoinTransaction.create({
        sender_id: null,
        receiver_id: attackerId,
        amount: refundAmount,
        type: 'game:attack_refund_half',
        description: `Refund 50% wager for attacking user ${target_user_id}`
      }, { transaction });

      await transaction.commit(); // ZSCoin DBのトランザクションをコミット
      res.status(200).json({ message: 'Attack successful!', result: 'win', attack_power: attackPower, defense_power: defensePower, loot: lootAmount });

    } else {
      // 攻撃失敗
      await transaction.commit(); // ZSCoin DBのトランザクションをコミット (軍資金は没収されるため)
      // TODO: 敗北ペナルティ（クールダウン）の適用
      let reverseSubjugation = false;
      if (isAttackerAskey && Math.random() < 0.5) {
        const existingTerritory = await gameDb.Territory.findOne({ where: { vassal_id: attackerId } });
        if (existingTerritory) {
          await existingTerritory.destroy();
        }
        await gameDb.Territory.create({
          lord_id: target_user_id,
          vassal_id: attackerId,
          acquired_at: new Date()
        });
        reverseSubjugation = true;
      }
      const message = reverseSubjugation
        ? 'Attack failed. You were subjugated in return.'
        : 'Attack failed.';
      res.status(200).json({
        message,
        result: 'lose',
        attack_power: attackPower,
        defense_power: defensePower,
        reverse_subjugation: reverseSubjugation
      });
    }

  } catch (error) {
    if (transaction) await transaction.rollback(); // エラー時はロールバック
    console.error('Error during attack:', error);
    res.status(500).json({ message: 'Internal server error during attack.' });
  }
});

module.exports = router;
