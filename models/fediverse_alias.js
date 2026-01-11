const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const FediverseAlias = sequelize.define('FediverseAlias', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true
    },
    alias: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true
    }
  }, {
    tableName: 'fediverse_aliases',
    timestamps: true
  });

  return FediverseAlias;
};
