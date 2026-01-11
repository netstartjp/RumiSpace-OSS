'use strict';
const { Model, DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  class Authenticator extends Model {}
  Authenticator.init({
    // SQL: credentialID
    credential_id: {
      type: DataTypes.STRING,
      primaryKey: true,
      allowNull: false
    },
    name: {
      type: DataTypes.STRING,
      allowNull: true
    },
    // SQL: credentialPublicKey
    public_key: {
      type: DataTypes.BLOB,
      allowNull: false
    },
    // SQL: counter
    counter: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0
    },
    // SQL: transports
    transports: {
      type: DataTypes.STRING, // Store as comma-separated string or JSON
      allowNull: true
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    credential_device_type: {
        type: DataTypes.STRING,
        allowNull: false
    },
    credential_backed_up: {
        type: DataTypes.BOOLEAN,
        allowNull: false
    }
  }, {
    sequelize,
    modelName: 'Authenticator',
    tableName: 'authenticators',
    underscored: true,
    timestamps: true
  });
  return Authenticator;
};
