'use strict';
const { Model, DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  class PushSubscription extends Model {}
  PushSubscription.init({
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    endpoint: {
      type: DataTypes.TEXT,
      allowNull: false,
      unique: true
    },
    p256dh: {
      type: DataTypes.STRING,
      allowNull: false
    },
    auth: {
      type: DataTypes.STRING,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'PushSubscription',
    tableName: 'push_subscriptions',
    underscored: true,
    timestamps: true
  });
  return PushSubscription;
};
