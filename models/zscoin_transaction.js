const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ZSCoinTransaction = sequelize.define('ZSCoinTransaction', {
    sender_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // Null for system rewards
    },
    receiver_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // Allow null when coins are spent/consumed
    },
    amount: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    type: {
      type: DataTypes.STRING, // 'reward', 'transfer', 'invitation'
      allowNull: false,
    },
    description: {
      type: DataTypes.STRING,
      allowNull: true,
    }
  }, {
    tableName: 'zscoin_transactions',
    timestamps: true
  });

  return ZSCoinTransaction;
};
