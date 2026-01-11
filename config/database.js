const { Sequelize } = require('sequelize');
const env = process.env.NODE_ENV || 'development';
const config = require('./config')[env];

// Sequelize インスタンスの作成
const sequelize = new Sequelize(config);

// モデルの読み込み
const User = require('./../models/user')(sequelize);
const Post = require('./../models/post')(sequelize);
const Hashtag = require('./../models/hashtag')(sequelize);
const PostHashtag = require('./../models/post_hashtag')(sequelize);
const Comment = require('./../models/comment')(sequelize); // 追加
const Role = require('./../models/role')(sequelize);
const UserRole = require('./../models/user_role')(sequelize);
const NostrChallenge = require('./../models/nostr_challenge')(sequelize);
const UsernameHistory = require('./../models/username_history')(sequelize);
const SiteSetting = require('./../models/site_setting')(sequelize);
const ContentReport = require('./../models/content_report')(sequelize);
const FediverseAlias = require('./../models/fediverse_alias')(sequelize);
const FediversePromptDismissal = require('./../models/fediverse_prompt_dismissal')(sequelize);
const SAuthClient = require('./../models/sauth_client')(sequelize);
const SAuthAuthCode = require('./../models/sauth_auth_code')(sequelize);
const SAuthAccessToken = require('./../models/sauth_access_token')(sequelize);

// モデルの関連付け
User.hasMany(Post, { foreignKey: 'user_id', as: 'posts' });
Post.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
Post.belongsToMany(Hashtag, { through: PostHashtag, foreignKey: 'post_id', otherKey: 'hashtag_id', as: 'hashtags' });
Hashtag.belongsToMany(Post, { through: PostHashtag, foreignKey: 'hashtag_id', otherKey: 'post_id', as: 'posts' });

User.hasMany(Comment, { foreignKey: 'user_id', as: 'comments' }); // Userは複数のCommentを持つ
Comment.belongsTo(User, { foreignKey: 'user_id', as: 'user' }); // Commentは1つのUserに属する

Post.hasMany(Comment, { foreignKey: 'post_id', as: 'comments' }); // Postは複数のCommentを持つ
Comment.belongsTo(Post, { foreignKey: 'post_id', as: 'post' }); // Commentは1つのPostに属する

Comment.hasMany(Comment, { foreignKey: 'parent_comment_id', as: 'replies' }); // Commentは複数の返信を持つ
Comment.belongsTo(Comment, { foreignKey: 'parent_comment_id', as: 'parentComment' }); // Commentは1つの親コメントを持つ

// Role関連
User.belongsToMany(Role, { through: UserRole, as: 'roles', foreignKey: 'user_id' });
Role.belongsToMany(User, { through: UserRole, as: 'users', foreignKey: 'role_id' });


const db = {
  sequelize,
  Sequelize,
  User,
  Post,
  Hashtag,
  PostHashtag,
  Comment,
  Role,
  UserRole,
  NostrChallenge,
  UsernameHistory,
  SiteSetting,
  ContentReport,
  FediverseAlias,
  FediversePromptDismissal,
  SAuthClient,
  SAuthAuthCode,
  SAuthAccessToken,
};


// --- Notification DB Setup (Separate DB) ---
const notificationConfig = require('./config').notification[env];
const notificationSequelize = new Sequelize(notificationConfig);
const Notification = require('./../models/notification')(notificationSequelize);

db.notificationSequelize = notificationSequelize;
db.Notification = Notification;

// 同期（テーブルがなければ作成）
notificationSequelize.sync();


// --- News DB Setup (Separate DB) ---
// Using a hardcoded config for simplicity or extend config.js if preferred. 
// Assuming similar structure to dev/prod env.
const newsStorage = env === 'test' ? ':memory:' : './news.sqlite';
const newsSequelize = new Sequelize({
  dialect: 'sqlite',
  storage: newsStorage,
  logging: config.logging
});
const News = require('./../models/news')(newsSequelize);

db.newsSequelize = newsSequelize;

db.News = News;



newsSequelize.sync();

// --- Reports DB Setup (Separate DB) ---
const reportsStorage = env === 'test' ? ':memory:' : './reports.sqlite';
const reportsSequelize = new Sequelize({
  dialect: 'sqlite',
  storage: reportsStorage,
  logging: config.logging
});
const Report = require('./../models/report')(reportsSequelize);

db.reportsSequelize = reportsSequelize;
db.Report = Report;

reportsSequelize.sync();

// --- Reactions DB Setup (Separate DB) ---
const reactionsStorage = env === 'test' ? ':memory:' : './reactions.sqlite';
const reactionsSequelize = new Sequelize({
  dialect: 'sqlite',
  storage: reactionsStorage,
  logging: config.logging
});
const ReactionDb = require('./../models/reaction')(reactionsSequelize);

db.reactionsSequelize = reactionsSequelize;
db.Reaction = ReactionDb;

reactionsSequelize.sync();

// --- TV DB Setup (Separate DB) ---
const tvStorage = env === 'test' ? ':memory:' : './tv.sqlite';
const tvSequelize = new Sequelize({
  dialect: 'sqlite',
  storage: tvStorage,
  logging: config.logging
});
const TVProgram = require('./../models/tv_program')(tvSequelize);
const TVAsset = require('./../models/tv_asset')(tvSequelize);

TVProgram.hasMany(TVAsset, { foreignKey: 'program_id', as: 'assets', onDelete: 'CASCADE' });
TVAsset.belongsTo(TVProgram, { foreignKey: 'program_id', as: 'program' });

db.tvSequelize = tvSequelize;
db.TVProgram = TVProgram;
db.TVAsset = TVAsset;

tvSequelize.sync().then(async () => {
  try {
    const tableInfo = await tvSequelize.getQueryInterface().describeTable('tv_assets');
    const updates = [];
    if (!tableInfo.original_path) {
      updates.push(tvSequelize.getQueryInterface().addColumn('tv_assets', 'original_path', {
        type: Sequelize.STRING,
        allowNull: true
      }));
    }
    if (!tableInfo.hls_path) {
      updates.push(tvSequelize.getQueryInterface().addColumn('tv_assets', 'hls_path', {
        type: Sequelize.STRING,
        allowNull: true
      }));
    }
    if (!tableInfo.encode_status) {
      updates.push(tvSequelize.getQueryInterface().addColumn('tv_assets', 'encode_status', {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'pending'
      }));
    }
    if (!tableInfo.encode_message) {
      updates.push(tvSequelize.getQueryInterface().addColumn('tv_assets', 'encode_message', {
        type: Sequelize.TEXT,
        allowNull: true
      }));
    }
    if (updates.length) {
      await Promise.all(updates);
      console.log('[DB] TV assets columns ensured');
    }
  } catch (err) {
    console.error('[DB] Error ensuring tv_assets columns:', err);
  }
});





// --- Profiles DB Setup (Separate DB for Display Names) ---
const profilesStorage = env === 'test' ? ':memory:' : './profiles.sqlite';
const profilesSequelize = new Sequelize({
  dialect: 'sqlite',
  storage: profilesStorage,
  logging: config.logging
});
const UserProfile = require('./../models/user_profile')(profilesSequelize);

db.profilesSequelize = profilesSequelize;
db.UserProfile = UserProfile;

profilesSequelize.sync().then(async () => {
  try {
    const tableInfo = await profilesSequelize.getQueryInterface().describeTable('user_profiles');
    if (!tableInfo.force_passwordless) {
      await profilesSequelize.getQueryInterface().addColumn('user_profiles', 'force_passwordless', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      });
      console.log('[DB] Added "force_passwordless" column to user_profiles table');
    }
    if (!tableInfo.notify_comment) {
      await profilesSequelize.getQueryInterface().addColumn('user_profiles', 'notify_comment', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true
      });
      console.log('[DB] Added "notify_comment" column');
    }
    if (!tableInfo.notify_reply) {
      await profilesSequelize.getQueryInterface().addColumn('user_profiles', 'notify_reply', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true
      });
      console.log('[DB] Added "notify_reply" column');
    }
    if (!tableInfo.icon_path) {
      await profilesSequelize.getQueryInterface().addColumn('user_profiles', 'icon_path', {
        type: Sequelize.STRING,
        allowNull: true
      });
      console.log('[DB] Added "icon_path" column');
    }
    if (!tableInfo.banner_path) {
      await profilesSequelize.getQueryInterface().addColumn('user_profiles', 'banner_path', {
        type: Sequelize.STRING,
        allowNull: true
      });
      console.log('[DB] Added "banner_path" column');
    }
  } catch (err) {
    console.error('[DB] Error checking/adding force_passwordless column:', err);
  }
});

// --- Credentials DB Setup (Passkeys) ---



const credentialsStorage = env === 'test' ? ':memory:' : './credentials.sqlite';



const credentialsSequelize = new Sequelize({



  dialect: 'sqlite',



  storage: credentialsStorage,



  logging: config.logging



});



const Authenticator = require('./../models/authenticator')(credentialsSequelize);







db.credentialsSequelize = credentialsSequelize;



db.Authenticator = Authenticator;







credentialsSequelize.sync();











// --- Sessions DB Setup (Active Login Sessions) ---



const sessionsStorage = env === 'test' ? ':memory:' : './sessions.sqlite';



const sessionsSequelize = new Sequelize({



  dialect: 'sqlite',



  storage: sessionsStorage,



  logging: config.logging



});



const UserSession = require('./../models/session')(sessionsSequelize);







db.sessionsSequelize = sessionsSequelize;



db.UserSession = UserSession;







sessionsSequelize.sync();











// --- Push Notifications DB Setup (Separate DB) ---



const pushStorage = env === 'test' ? ':memory:' : './push_subscriptions.sqlite';



const pushSequelize = new Sequelize({



  dialect: 'sqlite',



  storage: pushStorage,



  logging: config.logging



});



const PushSubscription = require('./../models/push_subscription')(pushSequelize);







db.pushSequelize = pushSequelize;



db.PushSubscription = PushSubscription;







pushSequelize.sync();











// --- Portfolio DB Setup (Separate DB) ---



const portfolioStorage = env === 'test' ? ':memory:' : './portfolios.sqlite';



const portfolioSequelize = new Sequelize({



  dialect: 'sqlite',



  storage: portfolioStorage,



  logging: config.logging



});



const PortfolioSettings = require('./../models/portfolio_settings')(portfolioSequelize);



const PortfolioItem = require('./../models/portfolio_item')(portfolioSequelize);



const PortfolioPage = require('./../models/portfolio_page')(portfolioSequelize);







db.portfolioSequelize = portfolioSequelize;



db.PortfolioSettings = PortfolioSettings;



db.PortfolioItem = PortfolioItem;



db.PortfolioPage = PortfolioPage;







portfolioSequelize.sync();











// --- Federation DB Setup (ActivityPub Keys & Followers) ---











const federationStorage = env === 'test' ? ':memory:' : './federation.sqlite';











const federationSequelize = new Sequelize({











  dialect: 'sqlite',











  storage: federationStorage,











  logging: config.logging











});











const FederationKey = require('./../models/federation_key')(federationSequelize);











const Follower = require('./../models/follower')(federationSequelize);























db.federationSequelize = federationSequelize;











db.FederationKey = FederationKey;











db.Follower = Follower;























// 同期を実行してテーブルを作成











federationSequelize.sync().then(async () => {
  console.log('[DB] Federation database synced (Followers table ensured)');

  try {
    const [indexes] = await federationSequelize.query("PRAGMA index_list('followers')");
    const uniqueIndexes = indexes.filter((idx) => idx[2] === 1).map((idx) => idx[1]);
    const hasComposite = uniqueIndexes.includes('followers_user_id_follower_actor_url');
    const hasAutoUser = uniqueIndexes.includes('sqlite_autoindex_followers_1');
    const hasAutoActor = uniqueIndexes.includes('sqlite_autoindex_followers_2');

    if (hasAutoUser || hasAutoActor || !hasComposite) {
      await federationSequelize.transaction(async (transaction) => {
        await federationSequelize.query(
          `CREATE TABLE followers_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            follower_actor_url VARCHAR(255) NOT NULL,
            follower_inbox_url VARCHAR(255),
            createdAt DATETIME NOT NULL,
            updatedAt DATETIME NOT NULL
          )`,
          { transaction }
        );

        await federationSequelize.query(
          `INSERT INTO followers_new (id, user_id, follower_actor_url, follower_inbox_url, createdAt, updatedAt)
           SELECT
             MIN(id) as id,
             user_id,
             follower_actor_url,
             MAX(follower_inbox_url) as follower_inbox_url,
             MAX(createdAt) as createdAt,
             MAX(updatedAt) as updatedAt
           FROM followers
           GROUP BY user_id, follower_actor_url`,
          { transaction }
        );

        await federationSequelize.query('DROP TABLE followers', { transaction });
        await federationSequelize.query('ALTER TABLE followers_new RENAME TO followers', { transaction });
        await federationSequelize.query(
          'CREATE UNIQUE INDEX followers_user_id_follower_actor_url ON followers (user_id, follower_actor_url)',
          { transaction }
        );
      });
      console.log('[DB] Federation followers table migrated to composite unique index');
    }
  } catch (err) {
    console.error('[DB] Error ensuring followers index:', err);
  }
}).catch(err => {
  console.error('[DB] Error syncing Federation database:', err);
});



























// --- Cloud DB Setup (Storage & Paint) ---

const cloudStorage = env === 'test' ? ':memory:' : './cloud.sqlite';

const cloudSequelize = new Sequelize({

  dialect: 'sqlite',

  storage: cloudStorage,

  logging: config.logging

});

const CloudFile = require('./../models/cloud_file')(cloudSequelize);

db.cloudSequelize = cloudSequelize;

db.CloudFile = CloudFile;

cloudSequelize.sync();


// --- ZSCoin DB Setup (Separate DB) ---

const zscoinStorage = env === 'test' ? ':memory:' : './zscoin.sqlite';

const zscoinSequelize = new Sequelize({

  dialect: 'sqlite',

  storage: zscoinStorage,

  logging: config.logging

});

const ZSCoin = require('./../models/zscoin')(zscoinSequelize);
const ZSCoinTransaction = require('./../models/zscoin_transaction')(zscoinSequelize);

db.zscoinSequelize = zscoinSequelize;

db.ZSCoin = ZSCoin;
db.ZSCoinTransaction = ZSCoinTransaction;

// Helper function to add ZSCoin to a user
db.addZSCoin = async function (userId, amount, type, description) {
  try {
    // Find or create ZSCoin record for user
    let [coinRecord] = await ZSCoin.findOrCreate({
      where: { user_id: userId },
      defaults: { balance: 0 }
    });

    // Update balance
    await coinRecord.increment('balance', { by: amount });

    // Create transaction record
    await ZSCoinTransaction.create({
      sender_id: null,
      receiver_id: userId,
      amount: amount,
      type: type,
      description: description
    });

    console.log(`[ZSCoin] Added ${amount} ZSCoin to user ${userId} (${type})`);
    return coinRecord;
  } catch (error) {
    console.error('[ZSCoin] Error adding ZSCoin:', error);
    throw error;
  }
};

// Sync ZSCoin database
zscoinSequelize.sync().then(() => {
  console.log('[DB] ZSCoin database synced successfully');
}).catch(err => {
  console.error('[DB] Error syncing ZSCoin database:', err);
});

// --- Gacha DB Setup (Separate DB) ---

const gachaStorage = env === 'test' ? ':memory:' : './gacha.sqlite';

const gachaSequelize = new Sequelize({

  dialect: 'sqlite',

  storage: gachaStorage,

  logging: config.logging

});

const GachaDraw = require('./../models/gacha_draw')(gachaSequelize);

db.gachaSequelize = gachaSequelize;
db.GachaDraw = GachaDraw;

gachaSequelize.authenticate().then(async () => {
  console.log('[DB] Gacha database synced successfully');

  try {
    const [tables] = await gachaSequelize.query("SELECT name FROM sqlite_master WHERE type='table' AND name='gacha_draws'");
    if (!tables.length) {
      await gachaSequelize.query(
        `CREATE TABLE gacha_draws (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          year INTEGER NOT NULL,
          event_key VARCHAR(255),
          event_date VARCHAR(255),
          draw_count INTEGER NOT NULL DEFAULT 0,
          createdAt DATETIME NOT NULL,
          updatedAt DATETIME NOT NULL
        )`
      );
      await gachaSequelize.query(
        'CREATE UNIQUE INDEX gacha_draws_user_id_event_key_event_date ON gacha_draws (user_id, event_key, event_date)'
      );
      console.log('[DB] Gacha draws table created');
      return;
    }

    const [columns] = await gachaSequelize.query("PRAGMA table_info('gacha_draws')");
    const columnNames = new Set(columns.map((col) => col.name));
    if (!columnNames.has('event_key')) {
      await gachaSequelize.query('ALTER TABLE gacha_draws ADD COLUMN event_key VARCHAR(255)');
    }
    if (!columnNames.has('event_date')) {
      await gachaSequelize.query('ALTER TABLE gacha_draws ADD COLUMN event_date VARCHAR(255)');
    }

    await gachaSequelize.query(
      `UPDATE gacha_draws
       SET event_key = 'year_end_free',
           event_date = printf('%04d-12-31', year)
       WHERE event_key IS NULL OR event_date IS NULL`
    );

    const [indexes] = await gachaSequelize.query("PRAGMA index_list('gacha_draws')");
    const uniqueIndexes = indexes.filter((idx) => idx[2] === 1).map((idx) => idx[1]);
    const hasComposite = uniqueIndexes.includes('gacha_draws_user_id_event_key_event_date');
    const hasBadUnique = uniqueIndexes.some((name) => name !== 'gacha_draws_user_id_event_key_event_date');

    if (hasBadUnique || !hasComposite) {
      await gachaSequelize.transaction(async (transaction) => {
        await gachaSequelize.query(
          `CREATE TABLE gacha_draws_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            year INTEGER NOT NULL,
            event_key VARCHAR(255),
            event_date VARCHAR(255),
            draw_count INTEGER NOT NULL DEFAULT 0,
            createdAt DATETIME NOT NULL,
            updatedAt DATETIME NOT NULL
          )`,
          { transaction }
        );

        await gachaSequelize.query(
          `INSERT INTO gacha_draws_new (id, user_id, year, event_key, event_date, draw_count, createdAt, updatedAt)
           SELECT
             MIN(id) as id,
             user_id,
             year,
             COALESCE(event_key, 'year_end_free') as event_key,
             COALESCE(event_date, printf('%04d-12-31', year)) as event_date,
             MAX(draw_count) as draw_count,
             MAX(createdAt) as createdAt,
             MAX(updatedAt) as updatedAt
           FROM gacha_draws
           GROUP BY user_id, event_key, event_date, year`,
          { transaction }
        );

        await gachaSequelize.query('DROP TABLE gacha_draws', { transaction });
        await gachaSequelize.query('ALTER TABLE gacha_draws_new RENAME TO gacha_draws', { transaction });
        await gachaSequelize.query(
          'CREATE UNIQUE INDEX gacha_draws_user_id_event_key_event_date ON gacha_draws (user_id, event_key, event_date)',
          { transaction }
        );
      });
      console.log('[DB] Gacha draws table migrated to event-based unique index');
    }
  } catch (err) {
    console.error('[DB] Error ensuring gacha columns/indexes:', err);
  }
}).catch(err => {
  console.error('[DB] Error syncing Gacha database:', err);
});


// --- Constellation DB Setup (Separate DB) ---

const constellationStorage = env === 'test' ? ':memory:' : './constellations.sqlite';

const constellationSequelize = new Sequelize({

  dialect: 'sqlite',

  storage: constellationStorage,

  logging: config.logging

});

const Constellation = require('./../models/constellation')(constellationSequelize);
const ConstellationItem = require('./../models/constellation_item')(constellationSequelize);

Constellation.hasMany(ConstellationItem, { foreignKey: 'constellation_id', as: 'items', onDelete: 'CASCADE' });
ConstellationItem.belongsTo(Constellation, { foreignKey: 'constellation_id', as: 'constellation' });

db.constellationSequelize = constellationSequelize;
db.Constellation = Constellation;
db.ConstellationItem = ConstellationItem;

constellationSequelize.sync();


// --- Ad DB Setup (ZenSky Ads) ---

const adStorage = env === 'test' ? ':memory:' : './ads.sqlite';

const adSequelize = new Sequelize({

  dialect: 'sqlite',

  storage: adStorage,

  logging: config.logging

});

const Ad = require('./../models/ad')(adSequelize);

// Note: Associations across different DBs (SQLite files) are tricky in Sequelize standard associations.
// We will handle the joins/lookups manually in the application logic (index.js) as we do for other separate DBs.

db.adSequelize = adSequelize;
db.Ad = Ad;

adSequelize.sync();


module.exports = db;
