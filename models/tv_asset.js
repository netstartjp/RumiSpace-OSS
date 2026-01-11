module.exports = (sequelize) => {
  const { DataTypes } = require('sequelize');

  const TVAsset = sequelize.define('TVAsset', {
    program_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    asset_type: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'video'
    },
    storage_path_or_url: {
      type: DataTypes.STRING,
      allowNull: false
    },
    original_path: {
      type: DataTypes.STRING,
      allowNull: true
    },
    hls_path: {
      type: DataTypes.STRING,
      allowNull: true
    },
    encode_status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'pending'
    },
    encode_message: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    duration: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    bitrate: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    sort_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    }
  }, {
    tableName: 'tv_assets'
  });

  return TVAsset;
};
