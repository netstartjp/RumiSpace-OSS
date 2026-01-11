'use strict';
const { Model, DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  class UserProfile extends Model {}
  UserProfile.init({
    user_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false
    },
    display_name: {
      type: DataTypes.STRING,
      allowNull: true
    },
    force_passwordless: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    notify_comment: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    },
    notify_reply: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    },
    icon_path: {
      type: DataTypes.STRING,
      allowNull: true
    },
    banner_path: {
      type: DataTypes.STRING,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'UserProfile',
    tableName: 'user_profiles',
    underscored: true,
    timestamps: true
  });
  return UserProfile;
};