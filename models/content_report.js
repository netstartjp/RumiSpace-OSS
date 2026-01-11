const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ContentReport = sequelize.define('ContentReport', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    post_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    reporter_user_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    reporter_username: {
      type: DataTypes.STRING,
      allowNull: true
    },
    reporter_ip: {
      type: DataTypes.STRING,
      allowNull: true
    },
    category: {
      type: DataTypes.STRING,
      allowNull: false
    },
    details: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'new'
    }
  }, {
    tableName: 'content_reports',
    timestamps: true
  });

  return ContentReport;
};
