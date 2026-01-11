const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const NostrChallenge = sequelize.define('NostrChallenge', {
    challenge: {
      type: DataTypes.STRING,
      allowNull: false
    },
    pubkey_hint: {
      type: DataTypes.STRING,
      allowNull: true
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false
    },
    used: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    }
  }, {
    tableName: 'nostr_challenges',
    timestamps: true
  });

  return NostrChallenge;
};
