'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Alliance extends Model {
    static associate(models) {
      // associations can be defined here
    }
  }
  Alliance.init({
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    user_id_1: {
      type: DataTypes.INTEGER,
      references: { model: 'users', key: 'id' }
    },
    user_id_2: {
      type: DataTypes.INTEGER,
      references: { model: 'users', key: 'id' }
    },
    status: {
      type: DataTypes.STRING,
      defaultValue: 'pending' // 'pending', 'active', 'broken'
    }
  }, {
    sequelize,
    modelName: 'Alliance',
    tableName: 'alliances',
    timestamps: true
  });
  return Alliance;
};
