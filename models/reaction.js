const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Reaction = sequelize.define('Reaction', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    post_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    emoji: {
      type: DataTypes.STRING,
      allowNull: false
    }
  }, {
    tableName: 'reactions',
    timestamps: true,
    indexes: [
      { unique: true, fields: ['post_id', 'user_id', 'emoji'] },
      { fields: ['post_id', 'emoji'] },
      { fields: ['user_id', 'post_id'] }
    ]
  });

  return Reaction;
};
