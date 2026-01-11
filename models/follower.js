const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Follower = sequelize.define('Follower', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'フォローされている自サーバーのユーザーID'
    },
    follower_actor_url: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'フォローしている外部ユーザーのActor URL'
    },
    follower_inbox_url: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'フォローしている外部ユーザーのInbox URL（配信先）'
    }
  }, {
    tableName: 'followers',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['user_id', 'follower_actor_url']
      }
    ]
  });

  return Follower;
};
