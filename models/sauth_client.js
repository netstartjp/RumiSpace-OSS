const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const SAuthClient = sequelize.define('SAuthClient', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false
    },
    client_id: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true
    },
    client_secret_hash: {
      type: DataTypes.STRING,
      allowNull: false
    },
    owner_user_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    redirect_uris: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]'
    }
  }, {
    tableName: 'sauth_clients',
    timestamps: true
  });

  return SAuthClient;
};
