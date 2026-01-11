const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const FediversePromptDismissal = sequelize.define('FediversePromptDismissal', {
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
    dismissed_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  }, {
    tableName: 'fediverse_prompt_dismissals',
    timestamps: true
  });

  return FediversePromptDismissal;
};
