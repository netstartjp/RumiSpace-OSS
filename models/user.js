const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const User = sequelize.define('User', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    username: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    password_hash: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    role: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'user'
    },
    bio: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    social_links: {
      type: DataTypes.JSON, // SQLiteではTEXTとして保存されますが、Sequelizeがパースしてくれます
      allowNull: true,
    },
    nostr_pubkey: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },
    miauth_user_id: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    miauth_host: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    last_ip: {
      type: DataTypes.STRING,
      allowNull: true
    },
    timeout_until: {
      type: DataTypes.DATE,
      allowNull: true
    }
  }, {
    // Other model options go here
    tableName: 'users', // テーブル名を明示的に指定
    timestamps: true,   // createdAt, updatedAt を自動で管理
  });

  return User;
};
