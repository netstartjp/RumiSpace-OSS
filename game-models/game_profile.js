'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class GameProfile extends Model {
    static associate(models) {
      // associations can be defined here
    }
  }
  GameProfile.init({
    user_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      references: { model: 'users', key: 'id' }
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    fortification_level: {
      type: DataTypes.INTEGER,
      defaultValue: 1
    },
    last_active_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    }
  }, {
    sequelize,
    modelName: 'GameProfile',
    tableName: 'game_profiles',
    timestamps: true
  });
  return GameProfile;
};
