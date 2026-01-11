const { Sequelize } = require('sequelize');
const env = process.env.NODE_ENV || 'development';
const config = require('./game-config')[env];

// Sequelize インスタンスの作成
const gameSequelize = new Sequelize(config);

// モデルの読み込み
const GameProfile = require('../game-models/game_profile')(gameSequelize, Sequelize.DataTypes);
const Territory = require('../game-models/territory')(gameSequelize, Sequelize.DataTypes);
const Alliance = require('../game-models/alliance')(gameSequelize, Sequelize.DataTypes);

// モデルの関連付け (もし必要ならここに書く)
// 例: GameProfile.belongsTo(db.User, { foreignKey: 'user_id' });
// ただし、別DBなのでアプリケーションロジックで対応するほうが安全

const gameDb = {
  sequelize: gameSequelize,
  Sequelize,
  GameProfile,
  Territory,
  Alliance,
};

// 同期（テーブルがなければ作成）
// マイグレーションで管理するため、ここでは sync() を呼ばない

module.exports = gameDb;
