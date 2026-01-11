'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Territory extends Model {
    static associate(models) {
      // associations can be defined here
    }
  }
  Territory.init({
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    lord_id: {
      type: DataTypes.INTEGER,
      references: { model: 'users', key: 'id' }
    },
    vassal_id: {
      type: DataTypes.INTEGER,
      unique: true,
      references: { model: 'users', key: 'id' }
    },
    acquired_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    }
  }, {
    sequelize,
    modelName: 'Territory',
    tableName: 'territories',
    timestamps: false // `acquired_at` で管理するため不要
  });
  return Territory;
};
