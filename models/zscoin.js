const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ZSCoin = sequelize.define('ZSCoin', {
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true
    },
    balance: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    }
  }, {
    tableName: 'zscoins',
    timestamps: true
  });

  return ZSCoin;
};
