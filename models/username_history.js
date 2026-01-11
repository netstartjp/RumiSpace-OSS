const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UsernameHistory = sequelize.define('UsernameHistory', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    username: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    }
  }, {
    tableName: 'username_histories',
    timestamps: true
  });

  return UsernameHistory;
};
