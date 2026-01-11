'use strict';
const { Model, DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  class FederationKey extends Model {}
  FederationKey.init({
    user_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false
    },
    public_key: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    private_key: {
      type: DataTypes.TEXT,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'FederationKey',
    tableName: 'federation_keys',
    underscored: true,
    timestamps: true
  });
  return FederationKey;
};
